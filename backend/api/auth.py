from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
import bcrypt
from database.models import User
from datetime import timedelta

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    
    if not all(key in data for key in ['username', 'email', 'password']):
        return jsonify({'error': 'Username, email, and password are required'}), 400
    
    if User.get_by_email(data['email']):
        return jsonify({'error': 'Email already registered'}), 400
    
    if User.get_by_username(data['username']):
        return jsonify({'error': 'Username already taken'}), 400
    
    password_bytes = data['password'].encode('utf-8')
    password_hash = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')
    
    user_data = {
        'username': data['username'],
        'email': data['email'],
        'password_hash': password_hash,
        'first_name': data.get('first_name', ''),
        'last_name': data.get('last_name', ''),
        'phone': data.get('phone', ''),
        'bio': data.get('bio', ''),
        'latitude': data.get('latitude'),
        'longitude': data.get('longitude'),
        'location_name': data.get('location_name', '')
    }
    
    user = User.create(user_data)
    
    if user:
        access_token = create_access_token(
            identity=user['id'],
            expires_delta=timedelta(hours=24)
        )
        return jsonify({
            'message': 'User registered successfully',
            'user': {
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'first_name': user.get('first_name'),
                'last_name': user.get('last_name'),
                'avatar_url': user.get('avatar_url'),
                'bio': user.get('bio'),
                'rating': user.get('rating'),
                'total_credits': user.get('total_credits'),
                'available_credits': user.get('available_credits')
            },
            'access_token': access_token
        }), 201
    
    return jsonify({'error': 'Registration failed'}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    
    if not all(key in data for key in ['email', 'password']):
        return jsonify({'error': 'Email and password are required'}), 400
    
    user = User.get_by_email(data['email'])
    
    if not user:
        return jsonify({'error': 'Invalid email or password'}), 401
    
    password_bytes = data['password'].encode('utf-8')
    stored_hash = user['password_hash'].encode('utf-8')
    
    if not bcrypt.checkpw(password_bytes, stored_hash):
        return jsonify({'error': 'Invalid email or password'}), 401
    
    access_token = create_access_token(
        identity=user['id'],
        expires_delta=timedelta(hours=24)
    )
    
    return jsonify({
        'message': 'Login successful',
        'user': {
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'first_name': user.get('first_name'),
            'last_name': user.get('last_name'),
            'avatar_url': user.get('avatar_url'),
            'bio': user.get('bio'),
            'rating': user.get('rating'),
            'total_credits': user.get('total_credits'),
            'available_credits': user.get('available_credits')
        },
        'access_token': access_token
    }), 200

@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    return jsonify({
        'user': {
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'first_name': user.get('first_name'),
            'last_name': user.get('last_name'),
            'phone': user.get('phone'),
            'avatar_url': user.get('avatar_url'),
            'bio': user.get('bio'),
            'rating': user.get('rating'),
            'review_count': user.get('review_count'),
            'total_credits': user.get('total_credits'),
            'available_credits': user.get('available_credits'),
            'latitude': user.get('latitude'),
            'longitude': user.get('longitude'),
            'location_name': user.get('location_name'),
            'verified': user.get('verified')
        }
    }), 200

@auth_bp.route('/me', methods=['PUT'])
@jwt_required()
def update_current_user():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    allowed_fields = ['first_name', 'last_name', 'phone', 'avatar_url', 'bio', 'latitude', 'longitude', 'location_name']
    update_data = {key: data[key] for key in allowed_fields if key in data}
    
    if 'password' in data:
        password_bytes = data['password'].encode('utf-8')
        update_data['password_hash'] = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')
    
    updated_user = User.update(user_id, update_data)
    
    if updated_user:
        return jsonify({
            'message': 'User updated successfully',
            'user': {
                'id': updated_user['id'],
                'username': updated_user['username'],
                'email': updated_user['email'],
                'first_name': updated_user.get('first_name'),
                'last_name': updated_user.get('last_name'),
                'phone': updated_user.get('phone'),
                'avatar_url': updated_user.get('avatar_url'),
                'bio': updated_user.get('bio'),
                'latitude': updated_user.get('latitude'),
                'longitude': updated_user.get('longitude'),
                'location_name': updated_user.get('location_name')
            }
        }), 200
    
    return jsonify({'error': 'Update failed'}), 500

@auth_bp.route('/check-username', methods=['GET'])
def check_username():
    username = request.args.get('username')
    if not username:
        return jsonify({'error': 'Username parameter required'}), 400
    
    user = User.get_by_username(username)
    return jsonify({
        'available': user is None,
        'username': username
    }), 200

@auth_bp.route('/check-email', methods=['GET'])
def check_email():
    email = request.args.get('email')
    if not email:
        return jsonify({'error': 'Email parameter required'}), 400
    
    user = User.get_by_email(email)
    return jsonify({
        'available': user is None,
        'email': email
    }), 200
