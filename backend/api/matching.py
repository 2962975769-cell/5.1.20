from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import User, Skill, UserSkill, SkillRequest
from database.neo4j_conn import run_query, run_query_single
from geopy.distance import geodesic

matching_bp = Blueprint('matching', __name__)

def calculate_distance(lat1, lon1, lat2, lon2):
    try:
        return geodesic((lat1, lon1), (lat2, lon2)).km
    except:
        return float('inf')

def calculate_match_score(user_skills, request_tags, request_category, distance_km):
    score = 0
    
    skill_match_score = 0
    for user_skill in user_skills:
        skill = user_skill.get('skill', {})
        if skill.get('category') == request_category:
            skill_match_score += 10
        
        skill_tags = skill.get('tags', [])
        common_tags = set(skill_tags) & set(request_tags)
        skill_match_score += len(common_tags) * 2
        
        proficiency = user_skill.get('relation', {}).get('proficiency', '')
        proficiency_scores = {'beginner': 1, 'intermediate': 2, 'advanced': 3, 'expert': 4}
        skill_match_score += proficiency_scores.get(proficiency, 0)
    
    score += skill_match_score
    
    distance_score = 0
    if distance_km <= 5:
        distance_score = 20
    elif distance_km <= 10:
        distance_score = 15
    elif distance_km <= 20:
        distance_score = 10
    elif distance_km <= 50:
        distance_score = 5
    else:
        distance_score = 0
    
    score += distance_score
    
    return {
        'total_score': score,
        'skill_match_score': skill_match_score,
        'distance_score': distance_score,
        'distance_km': distance_km
    }

@matching_bp.route('/providers', methods=['POST'])
@jwt_required()
def match_providers():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if 'skill_id' not in data:
        return jsonify({'error': 'Skill ID is required'}), 400
    
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    skill = Skill.get_by_id(data['skill_id'])
    if not skill:
        return jsonify({'error': 'Skill not found'}), 404
    
    user_lat = user.get('latitude')
    user_lon = user.get('longitude')
    radius_km = data.get('radius_km', 50)
    min_rating = data.get('min_rating', 0.0)
    available = data.get('available', True)
    
    query = """
    MATCH (provider:User)-[r:PROVIDES]->(s:Skill {id: $skill_id})
    WHERE r.is_available = $available
    AND provider.id <> $user_id
    AND provider.rating >= $min_rating
    """
    
    parameters = {
        'skill_id': data['skill_id'],
        'available': available,
        'user_id': user_id,
        'min_rating': min_rating
    }
    
    if user_lat and user_lon:
        query += """
        AND point.distance(
            point({latitude: provider.latitude, longitude: provider.longitude}),
            point({latitude: $user_lat, longitude: $user_lon})
        ) / 1000 <= $radius_km
        """
        parameters['user_lat'] = user_lat
        parameters['user_lon'] = user_lon
        parameters['radius_km'] = radius_km
    
    query += """
    OPTIONAL MATCH (provider)<-[:ABOUT]-(review:Review)
    RETURN 
        provider as user,
        r as skill_relation,
        COLLECT(review) as reviews
    """
    
    results = run_query(query, parameters)
    
    matched_providers = []
    for result in results:
        provider = result['user']
        skill_relation = result['skill_relation']
        reviews = result.get('reviews', [])
        
        provider_skills = [{
            'skill': skill,
            'relation': skill_relation
        }]
        
        distance_km = 0
        if user_lat and user_lon and provider.get('latitude') and provider.get('longitude'):
            distance_km = calculate_distance(
                user_lat, user_lon,
                provider['latitude'], provider['longitude']
            )
        
        match_scores = calculate_match_score(
            provider_skills,
            skill.get('tags', []),
            skill.get('category'),
            distance_km
        )
        
        avg_rating = 0.0
        if reviews:
            total_rating = sum(r.get('rating', 0) for r in reviews)
            avg_rating = total_rating / len(reviews)
        
        provider_data = {
            'user': {
                'id': provider['id'],
                'username': provider['username'],
                'first_name': provider.get('first_name'),
                'last_name': provider.get('last_name'),
                'avatar_url': provider.get('avatar_url'),
                'bio': provider.get('bio'),
                'rating': provider.get('rating', avg_rating),
                'review_count': provider.get('review_count', len(reviews)),
                'location_name': provider.get('location_name'),
                'verified': provider.get('verified')
            },
            'skill_details': {
                'skill': skill,
                'proficiency': skill_relation.get('proficiency'),
                'hourly_rate': skill_relation.get('hourly_rate'),
                'is_available': skill_relation.get('is_available')
            },
            'match_scores': match_scores,
            'distance_km': round(distance_km, 2) if distance_km else None
        }
        
        matched_providers.append(provider_data)
    
    matched_providers.sort(key=lambda x: x['match_scores']['total_score'], reverse=True)
    
    return jsonify({
        'skill': skill,
        'providers': matched_providers,
        'total_matches': len(matched_providers)
    }), 200

@matching_bp.route('/requests', methods=['POST'])
@jwt_required()
def match_requests():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    user = User.get_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    user_skills = UserSkill.get_user_skills(user_id)
    if not user_skills:
        return jsonify({
            'message': 'No skills found for this user',
            'requests': [],
            'total_matches': 0
        }), 200
    
    user_lat = user.get('latitude')
    user_lon = user.get('longitude')
    radius_km = data.get('radius_km', 50)
    status = data.get('status', 'open')
    
    matched_requests = []
    seen_requests = set()
    
    for user_skill in user_skills:
        skill = user_skill.get('skill', {})
        skill_id = skill.get('id')
        skill_category = skill.get('category')
        skill_tags = skill.get('tags', [])
        
        query = """
        MATCH (r:SkillRequest {status: $status})
        WHERE r.category = $category
        """
        
        parameters = {
            'status': status,
            'category': skill_category
        }
        
        if user_lat and user_lon:
            query += """
            AND point.distance(
                point({latitude: r.latitude, longitude: r.longitude}),
                point({latitude: $user_lat, longitude: $user_lon})
            ) / 1000 <= $radius_km
            """
            parameters['user_lat'] = user_lat
            parameters['user_lon'] = user_lon
            parameters['radius_km'] = radius_km
        
        query += """
        OPTIONAL MATCH (requester:User)-[:REQUESTED]->(r)
        RETURN r as request, requester
        """
        
        results = run_query(query, parameters)
        
        for result in results:
            request = result['request']
            requester = result.get('requester')
            request_id = request['id']
            
            if request_id in seen_requests:
                continue
            seen_requests.add(request_id)
            
            distance_km = 0
            if user_lat and user_lon and request.get('latitude') and request.get('longitude'):
                distance_km = calculate_distance(
                    user_lat, user_lon,
                    request['latitude'], request['longitude']
                )
            
            request_tags = request.get('tags', [])
            match_scores = calculate_match_score(
                [user_skill],
                request_tags,
                skill_category,
                distance_km
            )
            
            request_data = {
                'request': request,
                'requester': {
                    'id': requester['id'],
                    'username': requester['username'],
                    'first_name': requester.get('first_name'),
                    'last_name': requester.get('last_name'),
                    'avatar_url': requester.get('avatar_url'),
                    'rating': requester.get('rating'),
                    'verified': requester.get('verified')
                } if requester else None,
                'matched_skill': {
                    'skill': skill,
                    'proficiency': user_skill.get('relation', {}).get('proficiency'),
                    'hourly_rate': user_skill.get('relation', {}).get('hourly_rate')
                },
                'match_scores': match_scores,
                'distance_km': round(distance_km, 2) if distance_km else None
            }
            
            matched_requests.append(request_data)
    
    matched_requests.sort(key=lambda x: x['match_scores']['total_score'], reverse=True)
    
    return jsonify({
        'requests': matched_requests,
        'total_matches': len(matched_requests),
        'user_skills_count': len(user_skills)
    }), 200

@matching_bp.route('/recommendations', methods=['GET'])
@jwt_required()
def get_recommendations():
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    recommendation_type = request.args.get('type', 'both')
    limit = request.args.get('limit', 10, type=int)
    
    recommendations = {
        'providers': [],
        'requests': []
    }
    
    if recommendation_type in ['providers', 'both']:
        query = """
        MATCH (u:User {id: $user_id})-[:REQUESTED]->(r:SkillRequest)-[:FOR_SKILL|:RELATED_TO_REQUEST*0..1]-(s:Skill)
        WITH COLLECT(DISTINCT s.id) as requested_skills
        
        MATCH (u:User {id: $user_id})-[:BOOKED]->(b:Booking)-[:FOR_SKILL]->(s:Skill)
        WITH requested_skills + COLLECT(DISTINCT s.id) as all_skills
        
        UNWIND all_skills as skill_id
        MATCH (s:Skill {id: skill_id})<-[r:PROVIDES {is_available: true}]-(provider:User)
        WHERE provider.id <> $user_id
        
        OPTIONAL MATCH (u:User {id: $user_id})-[rel:CONNECTED_TO]-(provider)
        OPTIONAL MATCH (u:User {id: $user_id})-[:BOOKED]->(b:Booking)-[:WITH_PROVIDER]->(provider)
        
        RETURN 
            provider,
            s as skill,
            r as skill_relation,
            COUNT(rel) as connections,
            COUNT(b) as past_bookings
        ORDER BY (provider.rating * 10) + connections * 5 + past_bookings * 3 DESC
        LIMIT $limit
        """
        
        results = run_query(query, {'user_id': user_id, 'limit': limit})
        
        for result in results:
            provider = result['provider']
            skill = result['skill']
            skill_relation = result['skill_relation']
            
            recommendations['providers'].append({
                'user': {
                    'id': provider['id'],
                    'username': provider['username'],
                    'avatar_url': provider.get('avatar_url'),
                    'rating': provider.get('rating'),
                    'review_count': provider.get('review_count')
                },
                'skill': skill,
                'skill_details': {
                    'proficiency': skill_relation.get('proficiency'),
                    'hourly_rate': skill_relation.get('hourly_rate')
                },
                'connections': result.get('connections', 0),
                'past_bookings': result.get('past_bookings', 0)
            })
    
    if recommendation_type in ['requests', 'both']:
        query = """
        MATCH (u:User {id: $user_id})-[r:PROVIDES]->(s:Skill)
        WITH COLLECT(DISTINCT s.id) as user_skills, u
        
        UNWIND user_skills as skill_id
        MATCH (s:Skill {id: skill_id})
        MATCH (r:SkillRequest {status: 'open'})
        WHERE r.category = s.category
        AND NOT (u)-[:REQUESTED]->(r)
        
        OPTIONAL MATCH (requester:User)-[:REQUESTED]->(r)
        OPTIONAL MATCH (u)-[conn:CONNECTED_TO]-(requester)
        
        RETURN 
            r as request,
            requester,
            s as skill,
            COUNT(conn) as connections
        ORDER BY r.created_at DESC, connections DESC
        LIMIT $limit
        """
        
        results = run_query(query, {'user_id': user_id, 'limit': limit})
        
        for result in results:
            request = result['request']
            requester = result.get('requester')
            skill = result.get('skill')
            
            recommendations['requests'].append({
                'request': request,
                'requester': {
                    'id': requester['id'],
                    'username': requester['username'],
                    'avatar_url': requester.get('avatar_url'),
                    'rating': requester.get('rating')
                } if requester else None,
                'matched_skill': skill,
                'connections': result.get('connections', 0)
            })
    
    return jsonify(recommendations), 200
