from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import User, Review, UserSkill, CreditTransaction
from database.neo4j_conn import run_query, run_query_single

users_bp = Blueprint('users', __name__)

@users_bp.route('/<user_id>', methods=['GET'])
def get_user_profile(user_id):
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    user_skills = UserSkill.get_user_skills(user_id)
    reviews = Review.get_user_reviews(user_id)
    transactions = CreditTransaction.get_user_transactions(user_id)[:10]
    
    return jsonify({
        'user': {
            'id': user['id'],
            'username': user['username'],
            'first_name': user.get('first_name'),
            'last_name': user.get('last_name'),
            'avatar_url': user.get('avatar_url'),
            'bio': user.get('bio'),
            'rating': user.get('rating'),
            'review_count': user.get('review_count'),
            'total_credits': user.get('total_credits'),
            'available_credits': user.get('available_credits'),
            'location_name': user.get('location_name'),
            'verified': user.get('verified')
        },
        'skills': user_skills,
        'reviews': [{'review': r['review'], 'reviewer': r.get('reviewer')} for r in reviews],
        'recent_transactions': transactions
    }), 200

@users_bp.route('/<user_id>/reviews', methods=['GET'])
def get_user_reviews(user_id):
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    reviews = Review.get_user_reviews(user_id)
    
    return jsonify({
        'reviews': [{'review': r['review'], 'reviewer': r.get('reviewer')} for r in reviews]
    }), 200

@users_bp.route('/<user_id>/skills', methods=['GET'])
def get_user_skills(user_id):
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    user_skills = UserSkill.get_user_skills(user_id)
    
    return jsonify({
        'skills': user_skills
    }), 200

@users_bp.route('/search', methods=['GET'])
def search_users():
    keyword = request.args.get('keyword', '')
    skill_id = request.args.get('skill_id')
    latitude = request.args.get('latitude', type=float)
    longitude = request.args.get('longitude', type=float)
    radius_km = request.args.get('radius_km', 50, type=int)
    min_rating = request.args.get('min_rating', 0.0, type=float)
    available = request.args.get('available', type=bool)
    
    query = """
    MATCH (u:User)
    """
    
    conditions = []
    parameters = {}
    
    if keyword:
        conditions.append("""
        (u.username CONTAINS $keyword OR 
         u.first_name CONTAINS $keyword OR 
         u.last_name CONTAINS $keyword OR 
         u.bio CONTAINS $keyword)
        """)
        parameters['keyword'] = keyword
    
    if min_rating > 0:
        conditions.append("u.rating >= $min_rating")
        parameters['min_rating'] = min_rating
    
    if skill_id:
        query += """
        MATCH (u)-[r:PROVIDES]->(s:Skill {id: $skill_id})
        """
        parameters['skill_id'] = skill_id
        
        if available:
            conditions.append("r.is_available = true")
    
    if latitude and longitude:
        conditions.append("""
        point.distance(
            point({latitude: u.latitude, longitude: u.longitude}),
            point({latitude: $latitude, longitude: $longitude})
        ) / 1000 <= $radius_km
        """)
        parameters['latitude'] = latitude
        parameters['longitude'] = longitude
        parameters['radius_km'] = radius_km
    
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    
    query += """
    RETURN u as user
    ORDER BY u.rating DESC
    """
    
    results = run_query(query, parameters)
    
    users = []
    for result in results:
        user = result['user']
        user_data = {
            'id': user['id'],
            'username': user['username'],
            'first_name': user.get('first_name'),
            'last_name': user.get('last_name'),
            'avatar_url': user.get('avatar_url'),
            'bio': user.get('bio'),
            'rating': user.get('rating'),
            'review_count': user.get('review_count'),
            'location_name': user.get('location_name'),
            'verified': user.get('verified')
        }
        
        if latitude and longitude and user.get('latitude') and user.get('longitude'):
            from geopy.distance import geodesic
            user_data['distance_km'] = round(
                geodesic((latitude, longitude), (user['latitude'], user['longitude'])).km,
                2
            )
        
        users.append(user_data)
    
    return jsonify({
        'users': users
    }), 200

@users_bp.route('/me/reviews', methods=['GET'])
@jwt_required()
def get_my_reviews():
    user_id = get_jwt_identity()
    reviews = Review.get_user_reviews(user_id)
    
    return jsonify({
        'reviews': [{'review': r['review'], 'reviewer': r.get('reviewer')} for r in reviews]
    }), 200

@users_bp.route('/me/transactions', methods=['GET'])
@jwt_required()
def get_my_transactions():
    user_id = get_jwt_identity()
    transactions = CreditTransaction.get_user_transactions(user_id)
    
    return jsonify({
        'transactions': transactions
    }), 200

@users_bp.route('/me/credits', methods=['GET'])
@jwt_required()
def get_my_credits():
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    transactions = CreditTransaction.get_user_transactions(user_id)
    
    return jsonify({
        'total_credits': user.get('total_credits'),
        'available_credits': user.get('available_credits'),
        'recent_transactions': transactions[:10]
    }), 200

@users_bp.route('/me/credits/add', methods=['POST'])
@jwt_required()
def add_credits():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'amount' not in data or data['amount'] <= 0:
        return jsonify({'error': 'Valid amount required'}), 400
    
    transaction = CreditTransaction.create({
        'user_id': user_id,
        'amount': data['amount'],
        'transaction_type': 'credit',
        'description': data.get('description', 'Credits purchased')
    })
    
    if transaction:
        user = User.get_by_id(user_id)
        User.update(user_id, {'total_credits': user['total_credits'] + data['amount']})
        
        return jsonify({
            'message': 'Credits added successfully',
            'transaction': transaction['t'],
            'new_balance': transaction['u']['available_credits']
        }), 200
    
    return jsonify({'error': 'Failed to add credits'}), 500
