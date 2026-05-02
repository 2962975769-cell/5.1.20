from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import User, Booking
from database.neo4j_conn import run_query_single, run_query
import uuid
import json

webrtc_bp = Blueprint('webrtc', __name__)

active_rooms = {}
pending_signals = {}

@webrtc_bp.route('/rooms', methods=['POST'])
@jwt_required()
def create_room():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    booking_id = data.get('booking_id')
    target_user_id = data.get('target_user_id')
    
    if not booking_id and not target_user_id:
        return jsonify({'error': 'Either booking_id or target_user_id is required'}), 400
    
    target_user = None
    if target_user_id:
        target_user = User.get_by_id(target_user_id)
        if not target_user:
            return jsonify({'error': 'Target user not found'}), 404
    
    booking = None
    if booking_id:
        result = Booking.get_by_id(booking_id)
        if not result:
            return jsonify({'error': 'Booking not found'}), 404
        
        booking = result['booking']
        client = result.get('client')
        provider = result.get('provider')
        
        if client['id'] != user_id and provider['id'] != user_id:
            return jsonify({'error': 'Unauthorized for this booking'}), 403
        
        target_user_id = provider['id'] if client['id'] == user_id else client['id']
    
    room_id = str(uuid.uuid4())
    
    room = {
        'id': room_id,
        'created_by': user_id,
        'target_user_id': target_user_id,
        'booking_id': booking_id,
        'created_at': uuid.uuid1().time,
        'participants': [user_id],
        'offers': [],
        'answers': [],
        'ice_candidates': []
    }
    
    active_rooms[room_id] = room
    
    return jsonify({
        'room_id': room_id,
        'target_user_id': target_user_id,
        'message': 'Room created successfully'
    }), 201

@webrtc_bp.route('/rooms/<room_id>', methods=['GET'])
@jwt_required()
def get_room(room_id):
    user_id = get_jwt_identity()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    return jsonify({
        'room': room
    }), 200

@webrtc_bp.route('/rooms/<room_id>/join', methods=['POST'])
@jwt_required()
def join_room(room_id):
    user_id = get_jwt_identity()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if user_id not in room['participants']:
        room['participants'].append(user_id)
    
    return jsonify({
        'message': 'Joined room successfully',
        'participants': room['participants']
    }), 200

@webrtc_bp.route('/rooms/<room_id>/offer', methods=['POST'])
@jwt_required()
def send_offer(room_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if 'offer' not in data:
        return jsonify({'error': 'Offer is required'}), 400
    
    offer = {
        'user_id': user_id,
        'offer': data['offer'],
        'timestamp': uuid.uuid1().time
    }
    
    room['offers'].append(offer)
    
    return jsonify({
        'message': 'Offer sent successfully'
    }), 200

@webrtc_bp.route('/rooms/<room_id>/answer', methods=['POST'])
@jwt_required()
def send_answer(room_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if 'answer' not in data:
        return jsonify({'error': 'Answer is required'}), 400
    
    answer = {
        'user_id': user_id,
        'answer': data['answer'],
        'timestamp': uuid.uuid1().time
    }
    
    room['answers'].append(answer)
    
    return jsonify({
        'message': 'Answer sent successfully'
    }), 200

@webrtc_bp.route('/rooms/<room_id>/ice-candidate', methods=['POST'])
@jwt_required()
def send_ice_candidate(room_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    if 'candidate' not in data:
        return jsonify({'error': 'Candidate is required'}), 400
    
    ice_candidate = {
        'user_id': user_id,
        'candidate': data['candidate'],
        'timestamp': uuid.uuid1().time
    }
    
    room['ice_candidates'].append(ice_candidate)
    
    return jsonify({
        'message': 'ICE candidate sent successfully'
    }), 200

@webrtc_bp.route('/rooms/<room_id>/signals', methods=['GET'])
@jwt_required()
def get_signals(room_id):
    user_id = get_jwt_identity()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by'] and user_id != room['target_user_id']:
        return jsonify({'error': 'Unauthorized'}), 403
    
    last_seen = request.args.get('last_seen', 0, type=int)
    
    new_offers = [o for o in room['offers'] if o['timestamp'] > last_seen]
    new_answers = [a for a in room['answers'] if a['timestamp'] > last_seen]
    new_candidates = [c for c in room['ice_candidates'] if c['timestamp'] > last_seen]
    
    return jsonify({
        'offers': new_offers,
        'answers': new_answers,
        'ice_candidates': new_candidates,
        'current_timestamp': uuid.uuid1().time
    }), 200

@webrtc_bp.route('/rooms/<room_id>', methods=['DELETE'])
@jwt_required()
def close_room(room_id):
    user_id = get_jwt_identity()
    
    room = active_rooms.get(room_id)
    if not room:
        return jsonify({'error': 'Room not found'}), 404
    
    if user_id != room['created_by']:
        return jsonify({'error': 'Only the creator can close the room'}), 403
    
    del active_rooms[room_id]
    
    return jsonify({
        'message': 'Room closed successfully'
    }), 200

@webrtc_bp.route('/incoming-calls', methods=['GET'])
@jwt_required()
def get_incoming_calls():
    user_id = get_jwt_identity()
    
    incoming_rooms = []
    for room_id, room in active_rooms.items():
        if room['target_user_id'] == user_id and user_id not in room['participants']:
            incoming_rooms.append({
                'room_id': room_id,
                'created_by': room['created_by'],
                'booking_id': room.get('booking_id'),
                'created_at': room.get('created_at')
            })
    
    return jsonify({
        'incoming_calls': incoming_rooms
    }), 200

@webrtc_bp.route('/signal', methods=['POST'])
@jwt_required()
def send_signal():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['target_user_id', 'signal_type', 'signal_data']):
        return jsonify({'error': 'target_user_id, signal_type, and signal_data are required'}), 400
    
    target_user = User.get_by_id(data['target_user_id'])
    if not target_user:
        return jsonify({'error': 'Target user not found'}), 404
    
    signal = {
        'id': str(uuid.uuid4()),
        'from_user_id': user_id,
        'to_user_id': data['target_user_id'],
        'signal_type': data['signal_type'],
        'signal_data': data['signal_data'],
        'created_at': uuid.uuid1().time,
        'read': False
    }
    
    if data['target_user_id'] not in pending_signals:
        pending_signals[data['target_user_id']] = []
    
    pending_signals[data['target_user_id']].append(signal)
    
    return jsonify({
        'message': 'Signal sent',
        'signal_id': signal['id']
    }), 200

@webrtc_bp.route('/signals', methods=['GET'])
@jwt_required()
def get_pending_signals():
    user_id = get_jwt_identity()
    
    signals = pending_signals.get(user_id, [])
    unread_signals = [s for s in signals if not s.get('read')]
    
    for signal in signals:
        signal['read'] = True
    
    return jsonify({
        'signals': unread_signals
    }), 200
