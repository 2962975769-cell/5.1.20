from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import User, Booking, SkillRequest
from database.neo4j_conn import run_query_single
from datetime import datetime, timedelta

tasks_bp = Blueprint('tasks', __name__)

@tasks_bp.route('/queue-status', methods=['GET'])
@jwt_required()
def get_queue_status():
    return jsonify({
        'status': 'available',
        'pending_tasks': 0,
        'failed_tasks': 0
    }), 200

@tasks_bp.route('/send-notification', methods=['POST'])
@jwt_required()
def send_notification():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['recipient_id', 'message', 'type']):
        return jsonify({'error': 'Recipient ID, message, and type are required'}), 400
    
    recipient = User.get_by_id(data['recipient_id'])
    if not recipient:
        return jsonify({'error': 'Recipient not found'}), 404
    
    from database.neo4j_conn import run_query_single
    import uuid
    
    notification_id = str(uuid.uuid4())
    
    query = """
    CREATE (n:Notification {
        id: $id,
        message: $message,
        type: $type,
        read: false,
        created_at: timestamp()
    })
    WITH n
    MATCH (sender:User {id: $sender_id}), (recipient:User {id: $recipient_id})
    CREATE (sender)-[:SENT_NOTIFICATION {created_at: timestamp()}]->(n)
    CREATE (n)-[:FOR_USER {created_at: timestamp()}]->(recipient)
    RETURN n
    """
    
    result = run_query_single(query, {
        'id': notification_id,
        'message': data['message'],
        'type': data['type'],
        'sender_id': user_id,
        'recipient_id': data['recipient_id']
    })
    
    return jsonify({
        'message': 'Notification queued successfully',
        'notification_id': notification_id
    }), 200

@tasks_bp.route('/notifications', methods=['GET'])
@jwt_required()
def get_notifications():
    user_id = get_jwt_identity()
    unread_only = request.args.get('unread_only', 'false').lower() == 'true'
    
    from database.neo4j_conn import run_query
    
    query = """
    MATCH (u:User {id: $user_id})<-[:FOR_USER]-(n:Notification)
    """
    
    if unread_only:
        query += "WHERE n.read = false"
    
    query += """
    OPTIONAL MATCH (sender:User)-[:SENT_NOTIFICATION]->(n)
    RETURN n as notification, sender
    ORDER BY n.created_at DESC
    """
    
    results = run_query(query, {'user_id': user_id})
    
    notifications = []
    for result in results:
        notification = result['notification']
        sender = result.get('sender')
        
        notifications.append({
            'id': notification['id'],
            'message': notification['message'],
            'type': notification.get('type'),
            'read': notification.get('read', False),
            'created_at': notification.get('created_at'),
            'sender': {
                'id': sender['id'],
                'username': sender['username'],
                'avatar_url': sender.get('avatar_url')
            } if sender else None
        })
    
    return jsonify({
        'notifications': notifications,
        'unread_count': sum(1 for n in notifications if not n['read'])
    }), 200

@tasks_bp.route('/notifications/<notification_id>/read', methods=['POST'])
@jwt_required()
def mark_notification_read(notification_id):
    user_id = get_jwt_identity()
    
    from database.neo4j_conn import run_query_single
    
    query = """
    MATCH (u:User {id: $user_id})<-[:FOR_USER]-(n:Notification {id: $notification_id})
    SET n.read = true
    RETURN n
    """
    
    result = run_query_single(query, {
        'user_id': user_id,
        'notification_id': notification_id
    })
    
    if result:
        return jsonify({
            'message': 'Notification marked as read'
        }), 200
    
    return jsonify({'error': 'Notification not found or unauthorized'}), 404

@tasks_bp.route('/schedule-booking-reminder', methods=['POST'])
@jwt_required()
def schedule_booking_reminder():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'booking_id' not in data:
        return jsonify({'error': 'Booking ID is required'}), 400
    
    result = Booking.get_by_id(data['booking_id'])
    if not result:
        return jsonify({'error': 'Booking not found'}), 404
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if client['id'] != user_id and provider['id'] != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    reminder_time = data.get('reminder_time', booking['start_time'] - 3600000)
    
    return jsonify({
        'message': 'Reminder scheduled',
        'booking_id': data['booking_id'],
        'reminder_time': reminder_time
    }), 200

@tasks_bp.route('/cleanup-expired-bookings', methods=['POST'])
@jwt_required()
def cleanup_expired_bookings():
    user_id = get_jwt_identity()
    
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    from database.neo4j_conn import run_query
    import time
    
    current_time = int(time.time() * 1000)
    
    query = """
    MATCH (b:Booking)
    WHERE b.status = 'pending'
    AND b.end_time < $current_time
    SET b.status = 'expired',
        b.updated_at = timestamp()
    RETURN COUNT(b) as expired_count
    """
    
    result = run_query(query, {'current_time': current_time})
    expired_count = result[0]['expired_count'] if result else 0
    
    return jsonify({
        'message': 'Expired bookings cleanup task queued',
        'expired_count': expired_count
    }), 200

@tasks_bp.route('/process-match-notifications', methods=['POST'])
@jwt_required()
def process_match_notifications():
    user_id = get_jwt_identity()
    
    return jsonify({
        'message': 'Match notifications processing task queued'
    }), 200
