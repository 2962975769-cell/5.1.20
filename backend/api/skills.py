from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import Skill, UserSkill, SkillRequest, User

skills_bp = Blueprint('skills', __name__)

@skills_bp.route('/categories', methods=['GET'])
def get_categories():
    categories = Skill.get_all_categories()
    return jsonify({'categories': categories}), 200

@skills_bp.route('/skills', methods=['GET'])
def get_skills():
    keyword = request.args.get('keyword', '')
    category = request.args.get('category')
    
    if keyword:
        skills = Skill.search(keyword, category)
    else:
        from database.neo4j_conn import run_query
        query = """
        MATCH (s:Skill)
        RETURN s
        """
        results = run_query(query)
        skills = [r['s'] for r in results]
    
    return jsonify({'skills': skills}), 200

@skills_bp.route('/skills/<skill_id>', methods=['GET'])
def get_skill(skill_id):
    skill = Skill.get_by_id(skill_id)
    if not skill:
        return jsonify({'error': 'Skill not found'}), 404
    
    from database.neo4j_conn import run_query
    providers_query = """
    MATCH (s:Skill {id: $skill_id})<-[r:PROVIDES]-(u:User)
    WHERE r.is_available = true
    RETURN u as user, r as relation
    """
    providers = run_query(providers_query, {'skill_id': skill_id})
    
    return jsonify({
        'skill': skill,
        'providers': [{'user': p['user'], 'relation': p['relation']} for p in providers]
    }), 200

@skills_bp.route('/skills', methods=['POST'])
@jwt_required()
def create_skill():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['name', 'category']):
        return jsonify({'error': 'Name and category are required'}), 400
    
    existing_skill = Skill.get_by_name(data['name'])
    if existing_skill:
        return jsonify({
            'error': 'Skill already exists',
            'skill': existing_skill
        }), 409
    
    skill_data = {
        'name': data['name'],
        'category': data['category'],
        'description': data.get('description', ''),
        'tags': data.get('tags', [])
    }
    
    skill = Skill.create(skill_data)
    
    if skill:
        return jsonify({
            'message': 'Skill created successfully',
            'skill': skill
        }), 201
    
    return jsonify({'error': 'Failed to create skill'}), 500

@skills_bp.route('/my-skills', methods=['GET'])
@jwt_required()
def get_my_skills():
    user_id = get_jwt_identity()
    
    user_skills = UserSkill.get_user_skills(user_id)
    
    return jsonify({
        'skills': user_skills
    }), 200

@skills_bp.route('/my-skills', methods=['POST'])
@jwt_required()
def add_my_skill():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['skill_id', 'proficiency']):
        return jsonify({'error': 'Skill ID and proficiency are required'}), 400
    
    skill = Skill.get_by_id(data['skill_id'])
    if not skill:
        return jsonify({'error': 'Skill not found'}), 404
    
    proficiency = data['proficiency']
    if proficiency not in ['beginner', 'intermediate', 'advanced', 'expert']:
        return jsonify({'error': 'Invalid proficiency level'}), 400
    
    user_skill = UserSkill.add_skill(
        user_id=user_id,
        skill_id=data['skill_id'],
        proficiency=proficiency,
        hourly_rate=data.get('hourly_rate'),
        is_available=data.get('is_available', True)
    )
    
    if user_skill:
        return jsonify({
            'message': 'Skill added successfully',
            'skill': skill,
            'relation': user_skill['r']
        }), 201
    
    return jsonify({'error': 'Failed to add skill'}), 500

@skills_bp.route('/my-skills/<skill_id>', methods=['PUT'])
@jwt_required()
def update_my_skill(skill_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    from database.neo4j_conn import run_query_single
    
    set_clauses = []
    parameters = {'user_id': user_id, 'skill_id': skill_id}
    
    if 'proficiency' in data:
        if data['proficiency'] not in ['beginner', 'intermediate', 'advanced', 'expert']:
            return jsonify({'error': 'Invalid proficiency level'}), 400
        set_clauses.append("r.proficiency = $proficiency")
        parameters['proficiency'] = data['proficiency']
    
    if 'hourly_rate' in data:
        set_clauses.append("r.hourly_rate = $hourly_rate")
        parameters['hourly_rate'] = data['hourly_rate']
    
    if 'is_available' in data:
        set_clauses.append("r.is_available = $is_available")
        parameters['is_available'] = data['is_available']
    
    if not set_clauses:
        return jsonify({'error': 'No fields to update'}), 400
    
    query = f"""
    MATCH (u:User {{id: $user_id}})-[r:PROVIDES]->(s:Skill {{id: $skill_id}})
    SET {', '.join(set_clauses)}
    RETURN r, s
    """
    
    result = run_query_single(query, parameters)
    
    if result:
        return jsonify({
            'message': 'Skill updated successfully',
            'skill': result['s'],
            'relation': result['r']
        }), 200
    
    return jsonify({'error': 'Skill not found or update failed'}), 404

@skills_bp.route('/my-skills/<skill_id>', methods=['DELETE'])
@jwt_required()
def remove_my_skill(skill_id):
    user_id = get_jwt_identity()
    
    from database.neo4j_conn import run_query_single
    
    query = """
    MATCH (u:User {id: $user_id})-[r:PROVIDES]->(s:Skill {id: $skill_id})
    DELETE r
    RETURN s
    """
    
    result = run_query_single(query, {'user_id': user_id, 'skill_id': skill_id})
    
    if result:
        return jsonify({
            'message': 'Skill removed successfully'
        }), 200
    
    return jsonify({'error': 'Skill not found'}), 404

@skills_bp.route('/requests', methods=['GET'])
def get_skill_requests():
    keyword = request.args.get('keyword')
    category = request.args.get('category')
    status = request.args.get('status', 'open')
    latitude = request.args.get('latitude', type=float)
    longitude = request.args.get('longitude', type=float)
    radius_km = request.args.get('radius_km', 50, type=int)
    
    requests = SkillRequest.search(
        keyword=keyword,
        category=category,
        status=status,
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km
    )
    
    return jsonify({
        'requests': requests
    }), 200

@skills_bp.route('/requests/<request_id>', methods=['GET'])
def get_skill_request(request_id):
    result = SkillRequest.get_by_id(request_id)
    
    if not result:
        return jsonify({'error': 'Request not found'}), 404
    
    from database.models import Collaboration
    collaborators = Collaboration.get_request_collaborators(request_id)
    
    return jsonify({
        'request': result['request'],
        'requester': result.get('requester'),
        'collaborators': collaborators
    }), 200

@skills_bp.route('/my-requests', methods=['GET'])
@jwt_required()
def get_my_requests():
    user_id = get_jwt_identity()
    status = request.args.get('status')
    
    requests = SkillRequest.get_user_requests(user_id, status)
    
    return jsonify({
        'requests': requests
    }), 200

@skills_bp.route('/requests', methods=['POST'])
@jwt_required()
def create_skill_request():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not all(key in data for key in ['title', 'description', 'category']):
        return jsonify({'error': 'Title, description, and category are required'}), 400
    
    user = User.get_by_id(user_id)
    
    request_data = {
        'title': data['title'],
        'description': data['description'],
        'category': data['category'],
        'tags': data.get('tags', []),
        'budget_min': data.get('budget_min'),
        'budget_max': data.get('budget_max'),
        'urgency': data.get('urgency', 'normal'),
        'is_crowdsourced': data.get('is_crowdsourced', False),
        'max_collaborators': data.get('max_collaborators', 1),
        'requester_id': user_id,
        'latitude': data.get('latitude', user.get('latitude')),
        'longitude': data.get('longitude', user.get('longitude')),
        'location_name': data.get('location_name', user.get('location_name', ''))
    }
    
    skill_request = SkillRequest.create(request_data)
    
    if skill_request:
        return jsonify({
            'message': 'Skill request created successfully',
            'request': skill_request
        }), 201
    
    return jsonify({'error': 'Failed to create skill request'}), 500

@skills_bp.route('/requests/<request_id>', methods=['PUT'])
@jwt_required()
def update_skill_request(request_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    from database.neo4j_conn import run_query_single
    
    check_query = """
    MATCH (u:User {id: $user_id})-[:REQUESTED]->(r:SkillRequest {id: $request_id})
    RETURN r
    """
    result = run_query_single(check_query, {'user_id': user_id, 'request_id': request_id})
    
    if not result:
        return jsonify({'error': 'Request not found or unauthorized'}), 404
    
    set_clauses = []
    parameters = {'request_id': request_id}
    
    allowed_fields = ['title', 'description', 'category', 'tags', 'budget_min', 'budget_max', 'urgency', 'status', 'latitude', 'longitude', 'location_name']
    
    for field in allowed_fields:
        if field in data:
            set_clauses.append(f"r.{field} = ${field}")
            parameters[field] = data[field]
    
    if not set_clauses:
        return jsonify({'error': 'No fields to update'}), 400
    
    set_clauses.append("r.updated_at = timestamp()")
    
    query = f"""
    MATCH (r:SkillRequest {{id: $request_id}})
    SET {', '.join(set_clauses)}
    RETURN r
    """
    
    result = run_query_single(query, parameters)
    
    if result:
        return jsonify({
            'message': 'Request updated successfully',
            'request': result['r']
        }), 200
    
    return jsonify({'error': 'Update failed'}), 500

@skills_bp.route('/requests/<request_id>/join', methods=['POST'])
@jwt_required()
def join_request_as_collaborator(request_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    from database.neo4j_conn import run_query_single
    
    check_query = """
    MATCH (r:SkillRequest {id: $request_id})
    WHERE r.is_crowdsourced = true
    RETURN r
    """
    result = run_query_single(check_query, {'request_id': request_id})
    
    if not result:
        return jsonify({'error': 'Request is not crowdsourced or not found'}), 404
    
    from database.models import Collaboration
    
    collaboration = Collaboration.join_request(
        user_id=user_id,
        request_id=request_id,
        message=data.get('message', '')
    )
    
    if collaboration:
        return jsonify({
            'message': 'Successfully joined the request',
            'collaboration': collaboration['rel']
        }), 200
    
    return jsonify({'error': 'Failed to join request'}), 500

@skills_bp.route('/requests/<request_id>/collaborators/<collaborator_id>/status', methods=['PUT'])
@jwt_required()
def update_collaborator_status(request_id, collaborator_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    
    from database.neo4j_conn import run_query_single
    
    check_query = """
    MATCH (u:User {id: $user_id})-[:REQUESTED]->(r:SkillRequest {id: $request_id})
    RETURN r
    """
    result = run_query_single(check_query, {'user_id': user_id, 'request_id': request_id})
    
    if not result:
        return jsonify({'error': 'Unauthorized or request not found'}), 403
    
    status = data.get('status')
    if status not in ['accepted', 'rejected']:
        return jsonify({'error': 'Invalid status'}), 400
    
    from database.models import Collaboration
    
    collaboration = Collaboration.update_collaboration_status(
        user_id=collaborator_id,
        request_id=request_id,
        status=status
    )
    
    if collaboration:
        return jsonify({
            'message': 'Collaborator status updated',
            'collaboration': collaboration
        }), 200
    
    return jsonify({'error': 'Update failed'}), 500
