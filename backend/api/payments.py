from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from flask import current_app
import stripe
from database.models import User, Booking, CreditTransaction
from database.neo4j_conn import run_query_single

payments_bp = Blueprint('payments', __name__)

def get_stripe_client():
    stripe.api_key = current_app.config.get('STRIPE_SECRET_KEY')
    return stripe

@payments_bp.route('/config', methods=['GET'])
def get_payment_config():
    publishable_key = current_app.config.get('STRIPE_PUBLISHABLE_KEY', '')
    return jsonify({
        'publishable_key': publishable_key,
        'currency': 'usd'
    }), 200

@payments_bp.route('/create-payment-intent', methods=['POST'])
@jwt_required()
def create_payment_intent():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'amount' not in data or data['amount'] <= 0:
        return jsonify({'error': 'Valid amount is required'}), 400
    
    amount = int(data['amount'] * 100)
    
    try:
        stripe_client = get_stripe_client()
        intent = stripe_client.PaymentIntent.create(
            amount=amount,
            currency='usd',
            automatic_payment_methods={
                'enabled': True,
            },
            metadata={
                'user_id': user_id,
                'type': data.get('type', 'credit_purchase')
            }
        )
        
        return jsonify({
            'client_secret': intent['client_secret'],
            'payment_intent_id': intent['id'],
            'amount': data['amount']
        }), 200
        
    except stripe.error.StripeError as e:
        return jsonify({'error': str(e)}), 400

@payments_bp.route('/confirm-payment', methods=['POST'])
@jwt_required()
def confirm_payment():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'payment_intent_id' not in data:
        return jsonify({'error': 'Payment intent ID is required'}), 400
    
    try:
        stripe_client = get_stripe_client()
        intent = stripe_client.PaymentIntent.retrieve(data['payment_intent_id'])
        
        if intent['status'] != 'succeeded':
            return jsonify({'error': 'Payment not successful'}), 400
        
        if intent['metadata'].get('user_id') != user_id:
            return jsonify({'error': 'Payment intent does not match user'}), 403
        
        amount = intent['amount'] / 100
        
        CreditTransaction.create({
            'user_id': user_id,
            'amount': amount,
            'transaction_type': 'credit',
            'description': f'Stripe payment - {intent["id"]}',
            'booking_id': data.get('booking_id')
        })
        
        user = User.get_by_id(user_id)
        if user:
            User.update(user_id, {
                'total_credits': user['total_credits'] + amount
            })
        
        return jsonify({
            'message': 'Payment confirmed and credits added',
            'amount': amount,
            'payment_intent_id': intent['id']
        }), 200
        
    except stripe.error.StripeError as e:
        return jsonify({'error': str(e)}), 400

@payments_bp.route('/create-booking-payment', methods=['POST'])
@jwt_required()
def create_booking_payment():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'booking_id' not in data:
        return jsonify({'error': 'Booking ID is required'}), 400
    
    from database.models import Booking
    result = Booking.get_by_id(data['booking_id'])
    
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    
    if client['id'] != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if booking['status'] not in ['pending', 'confirmed']:
        return jsonify({'error': 'Cannot pay for this booking status'}), 400
    
    total_amount = booking.get('total_amount', 0)
    if total_amount <= 0:
        return jsonify({'error': 'Booking has no amount to pay'}), 400
    
    amount = int(total_amount * 100)
    
    try:
        stripe_client = get_stripe_client()
        intent = stripe_client.PaymentIntent.create(
            amount=amount,
            currency='usd',
            automatic_payment_methods={
                'enabled': True,
            },
            metadata={
                'user_id': user_id,
                'booking_id': data['booking_id'],
                'type': 'booking_payment'
            }
        )
        
        return jsonify({
            'client_secret': intent['client_secret'],
            'payment_intent_id': intent['id'],
            'amount': total_amount,
            'booking_id': data['booking_id']
        }), 200
        
    except stripe.error.StripeError as e:
        return jsonify({'error': str(e)}), 400

@payments_bp.route('/webhook', methods=['POST'])
def stripe_webhook():
    payload = request.get_data(as_text=True)
    sig_header = request.headers.get('Stripe-Signature')
    endpoint_secret = current_app.config.get('STRIPE_WEBHOOK_SECRET')
    
    if not endpoint_secret:
        return jsonify({'error': 'Webhook not configured'}), 500
    
    try:
        stripe_client = get_stripe_client()
        event = stripe_client.Webhook.construct_event(
            payload, sig_header, endpoint_secret
        )
    except ValueError as e:
        return jsonify({'error': 'Invalid payload'}), 400
    except stripe.error.SignatureVerificationError as e:
        return jsonify({'error': 'Invalid signature'}), 400
    
    if event['type'] == 'payment_intent.succeeded':
        payment_intent = event['data']['object']
        user_id = payment_intent['metadata'].get('user_id')
        booking_id = payment_intent['metadata'].get('booking_id')
        payment_type = payment_intent['metadata'].get('type', 'credit_purchase')
        
        if user_id:
            amount = payment_intent['amount'] / 100
            
            CreditTransaction.create({
                'user_id': user_id,
                'amount': amount,
                'transaction_type': 'credit',
                'description': f'Stripe webhook - {payment_type} - {payment_intent["id"]}',
                'booking_id': booking_id
            })
            
            user = User.get_by_id(user_id)
            if user:
                User.update(user_id, {
                    'total_credits': user['total_credits'] + amount
                })
            
            if booking_id:
                update_query = """
                MATCH (b:Booking {id: $booking_id})
                SET b.payment_status = 'paid',
                    b.payment_intent_id = $payment_intent_id
                RETURN b
                """
                run_query_single(update_query, {
                    'booking_id': booking_id,
                    'payment_intent_id': payment_intent['id']
                })
    
    return jsonify({'success': True}), 200

@payments_bp.route('/transfer-credits', methods=['POST'])
@jwt_required()
def transfer_credits():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['recipient_id', 'amount']):
        return jsonify({'error': 'Recipient ID and amount are required'}), 400
    
    amount = data['amount']
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    
    sender = User.get_by_id(user_id)
    if not sender:
        return jsonify({'error': 'Sender not found'}), 404
    
    if sender['available_credits'] < amount:
        return jsonify({'error': 'Insufficient credits'}), 400
    
    recipient = User.get_by_id(data['recipient_id'])
    if not recipient:
        return jsonify({'error': 'Recipient not found'}), 404
    
    CreditTransaction.create({
        'user_id': user_id,
        'amount': -amount,
        'transaction_type': 'transfer_out',
        'description': f'Transferred to {recipient["username"]}'
    })
    
    CreditTransaction.create({
        'user_id': data['recipient_id'],
        'amount': amount,
        'transaction_type': 'transfer_in',
        'description': f'Received from {sender["username"]}'
    })
    
    User.update(user_id, {
        'available_credits': sender['available_credits'] - amount
    })
    
    User.update(data['recipient_id'], {
        'available_credits': recipient['available_credits'] + amount,
        'total_credits': recipient['total_credits'] + amount
    })
    
    return jsonify({
        'message': 'Credits transferred successfully',
        'amount': amount,
        'recipient': {
            'id': recipient['id'],
            'username': recipient['username']
        }
    }), 200
