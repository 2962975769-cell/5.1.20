from .neo4j_conn import run_query, run_query_single
from datetime import datetime
import uuid

class User:
    @staticmethod
    def create(user_data):
        user_id = str(uuid.uuid4())
        query = """
        CREATE (u:User {
            id: $id,
            username: $username,
            email: $email,
            password_hash: $password_hash,
            first_name: $first_name,
            last_name: $last_name,
            phone: $phone,
            avatar_url: $avatar_url,
            bio: $bio,
            rating: 0.0,
            review_count: 0,
            total_credits: 100,
            available_credits: 100,
            created_at: timestamp(),
            updated_at: timestamp(),
            latitude: $latitude,
            longitude: $longitude,
            location_name: $location_name,
            verified: false
        })
        RETURN u
        """
        parameters = {
            'id': user_id,
            'username': user_data['username'],
            'email': user_data['email'],
            'password_hash': user_data['password_hash'],
            'first_name': user_data.get('first_name', ''),
            'last_name': user_data.get('last_name', ''),
            'phone': user_data.get('phone', ''),
            'avatar_url': user_data.get('avatar_url', ''),
            'bio': user_data.get('bio', ''),
            'latitude': user_data.get('latitude'),
            'longitude': user_data.get('longitude'),
            'location_name': user_data.get('location_name', '')
        }
        result = run_query_single(query, parameters)
        return result['u'] if result else None

    @staticmethod
    def get_by_id(user_id):
        query = """
        MATCH (u:User {id: $id})
        RETURN u
        """
        result = run_query_single(query, {'id': user_id})
        return result['u'] if result else None

    @staticmethod
    def get_by_email(email):
        query = """
        MATCH (u:User {email: $email})
        RETURN u
        """
        result = run_query_single(query, {'email': email})
        return result['u'] if result else None

    @staticmethod
    def get_by_username(username):
        query = """
        MATCH (u:User {username: $username})
        RETURN u
        """
        result = run_query_single(query, {'username': username})
        return result['u'] if result else None

    @staticmethod
    def update(user_id, user_data):
        set_clauses = []
        parameters = {'id': user_id, 'updated_at': int(datetime.now().timestamp() * 1000)}
        
        for key, value in user_data.items():
            if key not in ['id', 'created_at']:
                set_clauses.append(f"u.{key} = ${key}")
                parameters[key] = value
        
        set_clauses.append("u.updated_at = $updated_at")
        
        query = f"""
        MATCH (u:User {{id: $id}})
        SET {', '.join(set_clauses)}
        RETURN u
        """
        result = run_query_single(query, parameters)
        return result['u'] if result else None

class Skill:
    @staticmethod
    def create(skill_data):
        skill_id = str(uuid.uuid4())
        query = """
        CREATE (s:Skill {
            id: $id,
            name: $name,
            category: $category,
            description: $description,
            tags: $tags,
            created_at: timestamp()
        })
        RETURN s
        """
        parameters = {
            'id': skill_id,
            'name': skill_data['name'],
            'category': skill_data['category'],
            'description': skill_data.get('description', ''),
            'tags': skill_data.get('tags', [])
        }
        result = run_query_single(query, parameters)
        return result['s'] if result else None

    @staticmethod
    def get_by_id(skill_id):
        query = """
        MATCH (s:Skill {id: $id})
        RETURN s
        """
        result = run_query_single(query, {'id': skill_id})
        return result['s'] if result else None

    @staticmethod
    def get_by_name(name):
        query = """
        MATCH (s:Skill {name: $name})
        RETURN s
        """
        result = run_query_single(query, {'name': name})
        return result['s'] if result else None

    @staticmethod
    def search(keyword, category=None):
        query = """
        MATCH (s:Skill)
        WHERE (s.name CONTAINS $keyword OR s.description CONTAINS $keyword OR $keyword IN s.tags)
        AND ($category IS NULL OR s.category = $category)
        RETURN s
        """
        return run_query(query, {'keyword': keyword, 'category': category})

    @staticmethod
    def get_all_categories():
        query = """
        MATCH (s:Skill)
        RETURN DISTINCT s.category as category
        """
        results = run_query(query)
        return [r['category'] for r in results if r['category']]

class UserSkill:
    @staticmethod
    def add_skill(user_id, skill_id, proficiency, hourly_rate=None, is_available=True):
        query = """
        MATCH (u:User {id: $user_id}), (s:Skill {id: $skill_id})
        MERGE (u)-[r:PROVIDES {
            proficiency: $proficiency,
            hourly_rate: $hourly_rate,
            is_available: $is_available,
            created_at: timestamp()
        }]->(s)
        RETURN r, u, s
        """
        parameters = {
            'user_id': user_id,
            'skill_id': skill_id,
            'proficiency': proficiency,
            'hourly_rate': hourly_rate,
            'is_available': is_available
        }
        result = run_query_single(query, parameters)
        return result if result else None

    @staticmethod
    def get_user_skills(user_id):
        query = """
        MATCH (u:User {id: $user_id})-[r:PROVIDES]->(s:Skill)
        RETURN s as skill, r as relation
        """
        results = run_query(query, {'user_id': user_id})
        return [{'skill': r['skill'], 'relation': r['relation']} for r in results]

class SkillRequest:
    @staticmethod
    def create(request_data):
        request_id = str(uuid.uuid4())
        query = """
        CREATE (r:SkillRequest {
            id: $id,
            title: $title,
            description: $description,
            category: $category,
            tags: $tags,
            budget_min: $budget_min,
            budget_max: $budget_max,
            urgency: $urgency,
            status: 'open',
            is_crowdsourced: $is_crowdsourced,
            max_collaborators: $max_collaborators,
            created_at: timestamp(),
            updated_at: timestamp(),
            latitude: $latitude,
            longitude: $longitude,
            location_name: $location_name
        })
        WITH r
        MATCH (u:User {id: $requester_id})
        CREATE (u)-[:REQUESTED {created_at: timestamp()}]->(r)
        RETURN r
        """
        parameters = {
            'id': request_id,
            'title': request_data['title'],
            'description': request_data['description'],
            'category': request_data['category'],
            'tags': request_data.get('tags', []),
            'budget_min': request_data.get('budget_min'),
            'budget_max': request_data.get('budget_max'),
            'urgency': request_data.get('urgency', 'normal'),
            'is_crowdsourced': request_data.get('is_crowdsourced', False),
            'max_collaborators': request_data.get('max_collaborators', 1),
            'requester_id': request_data['requester_id'],
            'latitude': request_data.get('latitude'),
            'longitude': request_data.get('longitude'),
            'location_name': request_data.get('location_name', '')
        }
        result = run_query_single(query, parameters)
        return result['r'] if result else None

    @staticmethod
    def get_by_id(request_id):
        query = """
        MATCH (r:SkillRequest {id: $id})
        OPTIONAL MATCH (u:User)-[:REQUESTED]->(r)
        RETURN r as request, COLLECT(u)[0] as requester
        """
        result = run_query_single(query, {'id': request_id})
        return result if result else None

    @staticmethod
    def get_user_requests(user_id, status=None):
        query = """
        MATCH (u:User {id: $user_id})-[:REQUESTED]->(r:SkillRequest)
        WHERE ($status IS NULL OR r.status = $status)
        RETURN r as request
        ORDER BY r.created_at DESC
        """
        results = run_query(query, {'user_id': user_id, 'status': status})
        return [r['request'] for r in results]

    @staticmethod
    def search(keyword=None, category=None, status='open', latitude=None, longitude=None, radius_km=50):
        query = """
        MATCH (r:SkillRequest {status: $status})
        WHERE ($keyword IS NULL OR r.title CONTAINS $keyword OR r.description CONTAINS $keyword OR $keyword IN r.tags)
        AND ($category IS NULL OR r.category = $category)
        """
        
        if latitude and longitude:
            query += """
            AND point.distance(point({latitude: r.latitude, longitude: r.longitude}),
                             point({latitude: $latitude, longitude: $longitude})) / 1000 <= $radius_km
            """
        
        query += """
        RETURN r as request
        ORDER BY r.created_at DESC
        """
        
        parameters = {
            'keyword': keyword,
            'category': category,
            'status': status,
            'latitude': latitude,
            'longitude': longitude,
            'radius_km': radius_km
        }
        
        results = run_query(query, parameters)
        return [r['request'] for r in results]

class Booking:
    @staticmethod
    def create(booking_data):
        booking_id = str(uuid.uuid4())
        query = """
        CREATE (b:Booking {
            id: $id,
            start_time: $start_time,
            end_time: $end_time,
            duration_minutes: $duration_minutes,
            hourly_rate: $hourly_rate,
            total_amount: $total_amount,
            status: 'pending',
            negotiation_status: 'pending',
            negotiation_price: $hourly_rate,
            created_at: timestamp(),
            updated_at: timestamp()
        })
        WITH b
        MATCH (client:User {id: $client_id}), (provider:User {id: $provider_id})
        MATCH (s:Skill {id: $skill_id})
        OPTIONAL MATCH (r:SkillRequest {id: $request_id})
        CREATE (client)-[:BOOKED {created_at: timestamp()}]->(b)
        CREATE (b)-[:WITH_PROVIDER {created_at: timestamp()}]->(provider)
        CREATE (b)-[:FOR_SKILL {created_at: timestamp()}]->(s)
        """
        if booking_data.get('request_id'):
            query += """
            CREATE (b)-[:RELATED_TO_REQUEST {created_at: timestamp()}]->(r)
            """
        query += """
        RETURN b
        """
        
        parameters = {
            'id': booking_id,
            'start_time': booking_data['start_time'],
            'end_time': booking_data['end_time'],
            'duration_minutes': booking_data['duration_minutes'],
            'hourly_rate': booking_data['hourly_rate'],
            'total_amount': booking_data['total_amount'],
            'client_id': booking_data['client_id'],
            'provider_id': booking_data['provider_id'],
            'skill_id': booking_data['skill_id'],
            'request_id': booking_data.get('request_id')
        }
        result = run_query_single(query, parameters)
        return result['b'] if result else None

    @staticmethod
    def get_by_id(booking_id):
        query = """
        MATCH (b:Booking {id: $id})
        OPTIONAL MATCH (client:User)-[:BOOKED]->(b)
        OPTIONAL MATCH (b)-[:WITH_PROVIDER]->(provider:User)
        OPTIONAL MATCH (b)-[:FOR_SKILL]->(s:Skill)
        RETURN b as booking, client, provider, s as skill
        """
        result = run_query_single(query, {'id': booking_id})
        return result if result else None

    @staticmethod
    def get_user_bookings(user_id, role='client', status=None):
        if role == 'client':
            query = """
            MATCH (u:User {id: $user_id})-[:BOOKED]->(b:Booking)
            WHERE ($status IS NULL OR b.status = $status)
            OPTIONAL MATCH (b)-[:WITH_PROVIDER]->(provider:User)
            OPTIONAL MATCH (b)-[:FOR_SKILL]->(s:Skill)
            RETURN b as booking, provider, s as skill
            ORDER BY b.created_at DESC
            """
        else:
            query = """
            MATCH (u:User {id: $user_id})<-[:WITH_PROVIDER]-(b:Booking)
            WHERE ($status IS NULL OR b.status = $status)
            OPTIONAL MATCH (client:User)-[:BOOKED]->(b)
            OPTIONAL MATCH (b)-[:FOR_SKILL]->(s:Skill)
            RETURN b as booking, client, s as skill
            ORDER BY b.created_at DESC
            """
        
        return run_query(query, {'user_id': user_id, 'status': status})

    @staticmethod
    def get_time_slot_conflicts(user_id, start_time, end_time, booking_id=None):
        query = """
        MATCH (u:User {id: $user_id})
        MATCH (u)-[:BOOKED|:WITH_PROVIDER]-(b:Booking)
        WHERE b.status IN ['confirmed', 'pending']
        AND ($booking_id IS NULL OR b.id <> $booking_id)
        AND b.start_time < $end_time
        AND b.end_time > $start_time
        RETURN b as booking
        """
        parameters = {
            'user_id': user_id,
            'start_time': start_time,
            'end_time': end_time,
            'booking_id': booking_id
        }
        results = run_query(query, parameters)
        return [r['booking'] for r in results]

class Review:
    @staticmethod
    def create(review_data):
        review_id = str(uuid.uuid4())
        query = """
        CREATE (r:Review {
            id: $id,
            rating: $rating,
            comment: $comment,
            created_at: timestamp()
        })
        WITH r
        MATCH (reviewer:User {id: $reviewer_id})
        MATCH (reviewee:User {id: $reviewee_id})
        MATCH (b:Booking {id: $booking_id})
        CREATE (reviewer)-[:WROTE {created_at: timestamp()}]->(r)
        CREATE (r)-[:ABOUT {created_at: timestamp()}]->(reviewee)
        CREATE (r)-[:FOR_BOOKING {created_at: timestamp()}]->(b)
        RETURN r
        """
        parameters = {
            'id': review_id,
            'rating': review_data['rating'],
            'comment': review_data.get('comment', ''),
            'reviewer_id': review_data['reviewer_id'],
            'reviewee_id': review_data['reviewee_id'],
            'booking_id': review_data['booking_id']
        }
        result = run_query_single(query, parameters)
        
        if result:
            User.update_rating(review_data['reviewee_id'])
        
        return result['r'] if result else None

    @staticmethod
    def get_user_reviews(user_id):
        query = """
        MATCH (u:User {id: $user_id})<-[:ABOUT]-(r:Review)
        OPTIONAL MATCH (reviewer:User)-[:WROTE]->(r)
        RETURN r as review, reviewer
        ORDER BY r.created_at DESC
        """
        return run_query(query, {'user_id': user_id})

class Collaboration:
    @staticmethod
    def join_request(user_id, request_id, message=''):
        query = """
        MATCH (u:User {id: $user_id}), (r:SkillRequest {id: $request_id})
        MERGE (u)-[rel:COLLABORATES {
            status: 'pending',
            message: $message,
            joined_at: timestamp()
        }]->(r)
        RETURN rel, u, r
        """
        result = run_query_single(query, {
            'user_id': user_id,
            'request_id': request_id,
            'message': message
        })
        return result if result else None

    @staticmethod
    def get_request_collaborators(request_id, status=None):
        query = """
        MATCH (r:SkillRequest {id: $request_id})<-[rel:COLLABORATES]-(u:User)
        WHERE ($status IS NULL OR rel.status = $status)
        RETURN u as user, rel as relation
        """
        return run_query(query, {'request_id': request_id, 'status': status})

    @staticmethod
    def update_collaboration_status(user_id, request_id, status):
        query = """
        MATCH (u:User {id: $user_id})-[rel:COLLABORATES]->(r:SkillRequest {id: $request_id})
        SET rel.status = $status
        RETURN rel
        """
        result = run_query_single(query, {
            'user_id': user_id,
            'request_id': request_id,
            'status': status
        })
        return result['rel'] if result else None

class CreditTransaction:
    @staticmethod
    def create(transaction_data):
        transaction_id = str(uuid.uuid4())
        query = """
        CREATE (t:CreditTransaction {
            id: $id,
            amount: $amount,
            transaction_type: $transaction_type,
            description: $description,
            created_at: timestamp(),
            booking_id: $booking_id
        })
        WITH t
        MATCH (u:User {id: $user_id})
        CREATE (u)-[:HAD_TRANSACTION {created_at: timestamp()}]->(t)
        SET u.available_credits = u.available_credits + $amount
        RETURN t, u
        """
        parameters = {
            'id': transaction_id,
            'user_id': transaction_data['user_id'],
            'amount': transaction_data['amount'],
            'transaction_type': transaction_data['transaction_type'],
            'description': transaction_data.get('description', ''),
            'booking_id': transaction_data.get('booking_id')
        }
        result = run_query_single(query, parameters)
        return result if result else None

    @staticmethod
    def get_user_transactions(user_id):
        query = """
        MATCH (u:User {id: $user_id})-[:HAD_TRANSACTION]->(t:CreditTransaction)
        RETURN t as transaction
        ORDER BY t.created_at DESC
        """
        results = run_query(query, {'user_id': user_id})
        return [r['transaction'] for r in results]
