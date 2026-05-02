from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import Booking, User, Skill, SkillRequest, Review, CreditTransaction
from database.neo4j_conn import run_query, run_query_single
from datetime import datetime, timedelta

bookings_bp = Blueprint('bookings', __name__)

def parse_datetime(dt_str):
    if isinstance(dt_str, (int, float)):
        return int(dt_str)
    try:
        dt = datetime.fromisoformat(dt_str.replace('Z', '+00:00'))
        return int(dt.timestamp() * 1000)
    except:
        return None

@bookings_bp.route('/time-slots/<user_id>', methods=['GET'])
def get_user_time_slots(user_id):
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    date_param = request.args.get('date')
    if date_param:
        try:
            date = datetime.fromisoformat(date_param)
        except:
            return jsonify({'error': 'Invalid date format'}), 400
    else:
        date = datetime.now()
    
    day_start = datetime(date.year, date.month, date.day, 0, 0, 0)
    day_end = day_start + timedelta(days=1)
    
    day_start_ms = int(day_start.timestamp() * 1000)
    day_end_ms = int(day_end.timestamp() * 1000)
    
    query = """
    MATCH (u:User {id: $user_id})
    MATCH (u)-[:BOOKED|:WITH_PROVIDER]-(b:Booking)
    WHERE b.status IN ['confirmed', 'pending']
    AND b.start_time >= $day_start
    AND b.end_time <= $day_end
    RETURN b as booking
    ORDER BY b.start_time
    """
    
    results = run_query(query, {
        'user_id': user_id,
        'day_start': day_start_ms,
        'day_end': day_end_ms
    })
    
    booked_slots = []
    for result in results:
        booking = result['booking']
        booked_slots.append({
            'booking_id': booking['id'],
            'start_time': booking['start_time'],
            'end_time': booking['end_time'],
            'duration_minutes': booking['duration_minutes'],
            'status': booking['status']
        })
    
    working_hours_start = 8
    working_hours_end = 20
    slot_duration = 60
    
    available_slots = []
    current_time = datetime.now()
    
    for hour in range(working_hours_start, working_hours_end):
        slot_start = datetime(date.year, date.month, date.day, hour, 0, 0)
        slot_end = slot_start + timedelta(minutes=slot_duration)
        
        slot_start_ms = int(slot_start.timestamp() * 1000)
        slot_end_ms = int(slot_end.timestamp() * 1000)
        
        is_past = slot_start < current_time
        
        is_booked = False
        for booked in booked_slots:
            if (slot_start_ms < booked['end_time'] and 
                slot_end_ms > booked['start_time']):
                is_booked = True
                break
        
        available_slots.append({
            'start_time': slot_start_ms,
            'end_time': slot_end_ms,
            'duration_minutes': slot_duration,
            'is_available': not is_booked and not is_past,
            'is_past': is_past,
            'is_booked': is_booked
        })
    
    return jsonify({
        'user_id': user_id,
        'date': date.date().isoformat(),
        'booked_slots': booked_slots,
        'available_slots': available_slots,
        'working_hours': {
            'start': working_hours_start,
            'end': working_hours_end
        }
    }), 200

@bookings_bp.route('/check-conflict', methods=['POST'])
@jwt_required()
def check_conflict():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['start_time', 'end_time']):
        return jsonify({'error': 'Start time and end time are required'}), 400
    
    start_time = parse_datetime(data['start_time'])
    end_time = parse_datetime(data['end_time'])
    
    if not start_time or not end_time:
        return jsonify({'error': 'Invalid datetime format'}), 400
    
    booking_id = data.get('booking_id')
    
    conflicts = Booking.get_time_slot_conflicts(
        user_id=user_id,
        start_time=start_time,
        end_time=end_time,
        booking_id=booking_id
    )
    
    return jsonify({
        'has_conflict': len(conflicts) > 0,
        'conflicts': conflicts
    }), 200

@bookings_bp.route('/', methods=['POST'])
@jwt_required()
def create_booking():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    required_fields = ['provider_id', 'skill_id', 'start_time', 'end_time', 'hourly_rate']
    if not all(key in data for key in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400
    
    provider = User.get_by_id(data['provider_id'])
    if not provider:
        return jsonify({'error': 'Provider not found'}), 404
    
    skill = Skill.get_by_id(data['skill_id'])
    if not skill:
        return jsonify({'error': 'Skill not found'}), 404
    
    start_time = parse_datetime(data['start_time'])
    end_time = parse_datetime(data['end_time'])
    
    if not start_time or not end_time:
        return jsonify({'error': 'Invalid datetime format'}), 400
    
    if start_time >= end_time:
        return jsonify({'error': 'End time must be after start time'}), 400
    
    duration_minutes = int((end_time - start_time) / (1000 * 60))
    hourly_rate = float(data['hourly_rate'])
    total_amount = round((duration_minutes / 60) * hourly_rate, 2)
    
    client_conflicts = Booking.get_time_slot_conflicts(
        user_id=user_id,
        start_time=start_time,
        end_time=end_time
    )
    
    provider_conflicts = Booking.get_time_slot_conflicts(
        user_id=data['provider_id'],
        start_time=start_time,
        end_time=end_time
    )
    
    if client_conflicts or provider_conflicts:
        return jsonify({
            'error': 'Time slot conflict detected',
            'client_conflicts': client_conflicts,
            'provider_conflicts': provider_conflicts
        }), 409
    
    booking_data = {
        'client_id': user_id,
        'provider_id': data['provider_id'],
        'skill_id': data['skill_id'],
        'request_id': data.get('request_id'),
        'start_time': start_time,
        'end_time': end_time,
        'duration_minutes': duration_minutes,
        'hourly_rate': hourly_rate,
        'total_amount': total_amount
    }
    
    booking = Booking.create(booking_data)
    
    if booking:
        return jsonify({
            'message': 'Booking created successfully',
            'booking': booking
        }), 201
    
    return jsonify({'error': 'Failed to create booking'}), 500

@bookings_bp.route('/<booking_id>', methods=['GET'])
@jwt_required()
def get_booking(booking_id):
    user_id = get_jwt_identity()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    skill = result.get('skill')
    
    if client['id'] != user_id and provider['id'] != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    return jsonify({
        'booking': booking,
        'client': {
            'id': client['id'],
            'username': client['username'],
            'first_name': client.get('first_name'),
            'last_name': client.get('last_name'),
            'avatar_url': client.get('avatar_url')
        },
        'provider': {
            'id': provider['id'],
            'username': provider['username'],
            'first_name': provider.get('first_name'),
            'last_name': provider.get('last_name'),
            'avatar_url': provider.get('avatar_url'),
            'rating': provider.get('rating')
        },
        'skill': skill
    }), 200

@bookings_bp.route('/my-bookings', methods=['GET'])
@jwt_required()
def get_my_bookings():
    user_id = get_jwt_identity()
    role = request.args.get('role', 'client')
    status = request.args.get('status')
    
    if role not in ['client', 'provider']:
        return jsonify({'error': 'Invalid role'}), 400
    
    bookings = Booking.get_user_bookings(user_id, role, status)
    
    formatted_bookings = []
    for result in bookings:
        booking = result['booking']
        skill = result.get('skill')
        
        if role == 'client':
            other_party = result.get('provider')
        else:
            other_party = result.get('client')
        
        formatted_bookings.append({
            'booking': booking,
            'other_party': {
                'id': other_party['id'],
                'username': other_party['username'],
                'first_name': other_party.get('first_name'),
                'last_name': other_party.get('last_name'),
                'avatar_url': other_party.get('avatar_url'),
                'rating': other_party.get('rating')
            } if other_party else None,
            'skill': skill
        })
    
    return jsonify({
        'bookings': formatted_bookings,
        'role': role,
        'status': status
    }), 200

@bookings_bp.route('/<booking_id>/negotiate', methods=['POST'])
@jwt_required()
def negotiate_booking(booking_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if client['id'] != user_id and provider['id'] != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if booking['status'] != 'pending':
        return jsonify({'error': 'Cannot negotiate booking that is not pending'}), 400
    
    if 'price' not in data:
        return jsonify({'error': 'Price is required for negotiation'}), 400
    
    new_price = float(data['price'])
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.negotiation_price = $new_price,
        b.negotiation_status = 'pending_client'
    RETURN b
    """
    
    if client['id'] == user_id:
        update_query = """
        MATCH (b:Booking {id: $booking_id})
        SET b.negotiation_price = $new_price,
            b.negotiation_status = 'pending_provider'
        RETURN b
        """
    
    updated_booking = run_query_single(update_query, {
        'booking_id': booking_id,
        'new_price': new_price
    })
    
    if updated_booking:
        return jsonify({
            'message': 'Negotiation updated',
            'booking': updated_booking['b']
        }), 200
    
    return jsonify({'error': 'Failed to update negotiation'}), 500

@bookings_bp.route('/<booking_id>/accept', methods=['POST'])
@jwt_required()
def accept_booking(booking_id):
    user_id = get_jwt_identity()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if provider['id'] != user_id:
        return jsonify({'error': 'Only provider can accept booking'}), 403
    
    if booking['status'] != 'pending':
        return jsonify({'error': 'Cannot accept booking that is not pending'}), 400
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'confirmed',
        b.updated_at = timestamp()
    RETURN b
    """
    
    updated_booking = run_query_single(update_query, {'booking_id': booking_id})
    
    if updated_booking:
        return jsonify({
            'message': 'Booking accepted successfully',
            'booking': updated_booking['b']
        }), 200
    
    return jsonify({'error': 'Failed to accept booking'}), 500

@bookings_bp.route('/<booking_id>/cancel', methods=['POST'])
@jwt_required()
def cancel_booking(booking_id):
    user_id = get_jwt_identity()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if client['id'] != user_id and provider['id'] != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if booking['status'] in ['completed', 'cancelled']:
        return jsonify({'error': 'Cannot cancel this booking'}), 400
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'cancelled',
        b.updated_at = timestamp()
    RETURN b
    """
    
    updated_booking = run_query_single(update_query, {'booking_id': booking_id})
    
    if updated_booking:
        return jsonify({
            'message': 'Booking cancelled successfully',
            'booking': updated_booking['b']
        }), 200
    
    return jsonify({'error': 'Failed to cancel booking'}), 500

@bookings_bp.route('/<booking_id>/complete', methods=['POST'])
@jwt_required()
def complete_booking(booking_id):
    user_id = get_jwt_identity()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if client['id'] != user_id:
        return jsonify({'error': 'Only client can complete booking'}), 403
    
    if booking['status'] != 'confirmed':
        return jsonify({'error': 'Cannot complete booking that is not confirmed'}), 400
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'completed',
        b.updated_at = timestamp()
    RETURN b
    """
    
    updated_booking = run_query_single(update_query, {'booking_id': booking_id})
    
    if updated_booking:
        total_amount = booking.get('total_amount', 0)
        
        if total_amount > 0:
            credit_amount = int(total_amount)
            CreditTransaction.create({
                'user_id': provider['id'],
                'amount': credit_amount,
                'transaction_type': 'credit',
                'description': f'Earnings from booking #{booking_id}',
                'booking_id': booking_id
            })
            
            provider_data = User.get_by_id(provider['id'])
            if provider_data:
                User.update(provider['id'], {
                    'total_credits': provider_data['total_credits'] + credit_amount
                })
        
        return jsonify({
            'message': 'Booking completed successfully',
            'booking': updated_booking['b'],
            'credits_earned': int(total_amount) if total_amount > 0 else 0
        }), 200
    
    return jsonify({'error': 'Failed to complete booking'}), 500

@bookings_bp.route('/<booking_id>/review', methods=['POST'])
@jwt_required()
def add_review(booking_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    result = Booking.get_by_id(booking_id)
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if booking['status'] != 'completed':
        return jsonify({'error': 'Can only review completed bookings'}), 400
    
    reviewee_id = None
    if client['id'] == user_id:
        reviewee_id = provider['id']
    elif provider['id'] == user_id:
        reviewee_id = client['id']
    else:
        return jsonify({'error': 'Unauthorized'}), 403
    
    check_query = """
    MATCH (b:Booking {id: $booking_id})<-[:FOR_BOOKING]-(r:Review)
    RETURN r
    """
    existing_review = run_query_single(check_query, {'booking_id': booking_id})
    
    if existing_review:
        return jsonify({'error': 'Review already exists for this booking'}), 409
    
    if 'rating' not in data or not (1 <= data['rating'] <= 5):
        return jsonify({'error': 'Valid rating (1-5) is required'}), 400
    
    review_data = {
        'reviewer_id': user_id,
        'reviewee_id': reviewee_id,
        'booking_id': booking_id,
        'rating': data['rating'],
        'comment': data.get('comment', '')
    }
    
    review = Review.create(review_data)
    
    if review:
        return jsonify({
            'message': 'Review added successfully',
            'review': review
        }), 201
    
    return jsonify({'error': 'Failed to add review'}), 500
