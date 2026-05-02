from .neo4j_conn import (
    run_query, 
    run_query_single, 
    transaction, 
    create_node, 
    update_node, 
    get_node_by_id,
    execute_transaction
)
from datetime import datetime
import uuid
from utils.errors import DatabaseException, ErrorCode, ResourceException, BusinessException
from utils.logger import logger, log_database_operation, log_transaction
from utils.validators import (
    validate_latitude,
    validate_longitude,
    validate_positive_amount,
    validate_time_range,
    sanitize_string,
    validate_tags
)


class User:
    @staticmethod
    @log_database_operation(operation='create', entity_type='User')
    def create(user_data):
        user_id = str(uuid.uuid4())
        
        try:
            latitude = validate_latitude(user_data.get('latitude'))
            longitude = validate_longitude(user_data.get('longitude'))
        except Exception as e:
            logger.error(f"用户创建参数验证失败: {str(e)}")
            raise
        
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
            'username': sanitize_string(user_data['username'], max_length=50),
            'email': user_data['email'],
            'password_hash': user_data['password_hash'],
            'first_name': sanitize_string(user_data.get('first_name', ''), max_length=100, allow_empty=True),
            'last_name': sanitize_string(user_data.get('last_name', ''), max_length=100, allow_empty=True),
            'phone': user_data.get('phone'),
            'avatar_url': sanitize_string(user_data.get('avatar_url', ''), max_length=500, allow_empty=True),
            'bio': sanitize_string(user_data.get('bio', ''), max_length=500, allow_empty=True),
            'latitude': latitude,
            'longitude': longitude,
            'location_name': sanitize_string(user_data.get('location_name', ''), max_length=200, allow_empty=True)
        }
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                if record:
                    logger.info(f"用户创建成功: user_id={user_id}, username={parameters['username']}")
                    return record['u']
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"用户创建数据库操作失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="创建用户失败",
                original_exception=e
            )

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
        result = run_query_single(query, {'email': email.lower() if email else None})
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
    @log_database_operation(operation='update', entity_type='User')
    def update(user_id, user_data):
        set_clauses = []
        parameters = {'id': user_id, 'updated_at': int(datetime.now().timestamp() * 1000)}
        
        validated_data = {}
        for key, value in user_data.items():
            if key not in ['id', 'created_at']:
                if key == 'latitude':
                    validated_data[key] = validate_latitude(value)
                elif key == 'longitude':
                    validated_data[key] = validate_longitude(value)
                elif key == 'username':
                    validated_data[key] = sanitize_string(value, max_length=50)
                elif key in ['first_name', 'last_name']:
                    validated_data[key] = sanitize_string(value, max_length=100, allow_empty=True)
                elif key == 'bio':
                    validated_data[key] = sanitize_string(value, max_length=500, allow_empty=True)
                else:
                    validated_data[key] = value
        
        for key, value in validated_data.items():
            set_clauses.append(f"u.{key} = ${key}")
            parameters[key] = value
        
        set_clauses.append("u.updated_at = $updated_at")
        
        if not set_clauses:
            return User.get_by_id(user_id)
        
        query = f"""
        MATCH (u:User {{id: $id}})
        SET {', '.join(set_clauses)}
        RETURN u
        """
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                if record:
                    logger.info(f"用户更新成功: user_id={user_id}")
                    return record['u']
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"用户更新失败: user_id={user_id}, error={str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="更新用户失败",
                original_exception=e
            )

    @staticmethod
    @log_database_operation(operation='update_rating', entity_type='User')
    def update_rating(user_id):
        query = """
        MATCH (u:User {id: $user_id})<-[:ABOUT]-(r:Review)
        WITH u, AVG(r.rating) as avg_rating, COUNT(r) as review_count
        SET u.rating = COALESCE(avg_rating, 0.0),
            u.review_count = review_count,
            u.updated_at = timestamp()
        RETURN u
        """
        try:
            with transaction() as tx:
                result = tx.run(query, {'user_id': user_id})
                record = result.single()
                if record:
                    logger.info(f"用户评分更新成功: user_id={user_id}")
                    return record['u']
                return None
        except Exception as e:
            logger.error(f"用户评分更新失败: user_id={user_id}, error={str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="更新用户评分失败",
                original_exception=e
            )


class Skill:
    @staticmethod
    @log_database_operation(operation='create', entity_type='Skill')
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
            'name': sanitize_string(skill_data['name'], max_length=100),
            'category': sanitize_string(skill_data['category'], max_length=100),
            'description': sanitize_string(skill_data.get('description', ''), max_length=2000, allow_empty=True),
            'tags': validate_tags(skill_data.get('tags', []))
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
    @log_database_operation(operation='add', entity_type='UserSkill')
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
        
        if hourly_rate is not None:
            hourly_rate = validate_positive_amount(hourly_rate, allow_zero=True)
        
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
    @log_database_operation(operation='create', entity_type='SkillRequest')
    def create(request_data):
        request_id = str(uuid.uuid4())
        
        try:
            latitude = validate_latitude(request_data.get('latitude'))
            longitude = validate_longitude(request_data.get('longitude'))
        except Exception as e:
            logger.error(f"需求创建参数验证失败: {str(e)}")
            raise
        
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
            'title': sanitize_string(request_data['title'], max_length=200),
            'description': sanitize_string(request_data['description'], max_length=2000),
            'category': sanitize_string(request_data['category'], max_length=100),
            'tags': validate_tags(request_data.get('tags', [])),
            'budget_min': request_data.get('budget_min'),
            'budget_max': request_data.get('budget_max'),
            'urgency': request_data.get('urgency', 'normal'),
            'is_crowdsourced': bool(request_data.get('is_crowdsourced', False)),
            'max_collaborators': int(request_data.get('max_collaborators', 1)),
            'requester_id': request_data['requester_id'],
            'latitude': latitude,
            'longitude': longitude,
            'location_name': sanitize_string(request_data.get('location_name', ''), max_length=200, allow_empty=True)
        }
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                if record:
                    logger.info(f"需求创建成功: request_id={request_id}, title={parameters['title']}")
                    return record['r']
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"需求创建失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="创建需求失败",
                original_exception=e
            )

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
    @log_transaction
    @log_database_operation(operation='create', entity_type='Booking')
    def create(booking_data):
        booking_id = str(uuid.uuid4())
        
        try:
            time_range = validate_time_range(
                booking_data.get('start_time'),
                booking_data.get('end_time')
            )
            hourly_rate = validate_positive_amount(booking_data.get('hourly_rate', 0), allow_zero=True)
        except Exception as e:
            logger.error(f"预约创建参数验证失败: {str(e)}")
            raise
        
        client_conflicts = Booking.get_time_slot_conflicts(
            user_id=booking_data['client_id'],
            start_time=time_range['start_time'],
            end_time=time_range['end_time']
        )
        
        provider_conflicts = Booking.get_time_slot_conflicts(
            user_id=booking_data['provider_id'],
            start_time=time_range['start_time'],
            end_time=time_range['end_time']
        )
        
        if client_conflicts or provider_conflicts:
            logger.warning(f"预约时间冲突: client_id={booking_data['client_id']}, provider_id={booking_data['provider_id']}")
            raise BusinessException(
                error_code=ErrorCode.BOOKING_TIME_CONFLICT,
                message="时间槽与已有预约冲突",
                details={
                    'client_conflicts': client_conflicts,
                    'provider_conflicts': provider_conflicts
                }
            )
        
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
        
        has_request = booking_data.get('request_id') is not None
        if has_request:
            query += """
            CREATE (b)-[:RELATED_TO_REQUEST {created_at: timestamp()}]->(r)
            """
        
        query += """
        RETURN b
        """
        
        total_amount = round(
            (time_range['duration_minutes'] / 60) * hourly_rate,
            2
        )
        
        parameters = {
            'id': booking_id,
            'start_time': time_range['start_time'],
            'end_time': time_range['end_time'],
            'duration_minutes': time_range['duration_minutes'],
            'hourly_rate': hourly_rate,
            'total_amount': total_amount,
            'client_id': booking_data['client_id'],
            'provider_id': booking_data['provider_id'],
            'skill_id': booking_data['skill_id'],
            'request_id': booking_data.get('request_id')
        }
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                if record:
                    logger.info(f"预约创建成功: booking_id={booking_id}, client_id={parameters['client_id']}")
                    return record['b']
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"预约创建失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="创建预约失败",
                original_exception=e
            )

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
    @log_transaction
    @log_database_operation(operation='create', entity_type='Review')
    def create(review_data):
        review_id = str(uuid.uuid4())
        
        rating = review_data.get('rating', 3)
        if not (1 <= rating <= 5):
            rating = 3
        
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
            'rating': rating,
            'comment': sanitize_string(review_data.get('comment', ''), max_length=2000, allow_empty=True),
            'reviewer_id': review_data['reviewer_id'],
            'reviewee_id': review_data['reviewee_id'],
            'booking_id': review_data['booking_id']
        }
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                
                if record:
                    logger.info(f"评价创建成功: review_id={review_id}, reviewee_id={parameters['reviewee_id']}")
                    
                    update_rating_query = """
                    MATCH (u:User {id: $user_id})<-[:ABOUT]-(r:Review)
                    WITH u, AVG(r.rating) as avg_rating, COUNT(r) as review_count
                    SET u.rating = COALESCE(avg_rating, 0.0),
                        u.review_count = review_count,
                        u.updated_at = timestamp()
                    RETURN u
                    """
                    tx.run(update_rating_query, {'user_id': review_data['reviewee_id']})
                    logger.info(f"用户评分已更新: user_id={review_data['reviewee_id']}")
                    
                    return record['r']
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"评价创建失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="创建评价失败",
                original_exception=e
            )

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
    @log_database_operation(operation='join', entity_type='Collaboration')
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
            'message': sanitize_string(message, max_length=500, allow_empty=True)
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
    @log_database_operation(operation='update_status', entity_type='Collaboration')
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
    @log_transaction
    @log_database_operation(operation='create', entity_type='CreditTransaction')
    def create(transaction_data):
        transaction_id = str(uuid.uuid4())
        
        try:
            amount = validate_positive_amount(transaction_data['amount'], allow_zero=False)
        except Exception as e:
            logger.error(f"积分交易参数验证失败: {str(e)}")
            raise
        
        user = User.get_by_id(transaction_data['user_id'])
        if not user:
            raise ResourceException(
                error_code=ErrorCode.RESOURCE_NOT_FOUND,
                message="用户不存在",
                details={'user_id': transaction_data['user_id']}
            )
        
        if transaction_data.get('transaction_type') == 'debit':
            available_credits = user.get('available_credits', 0)
            if available_credits < amount:
                raise BusinessException(
                    error_code=ErrorCode.INSUFFICIENT_CREDITS,
                    message="积分不足",
                    details={
                        'available': available_credits,
                        'required': amount
                    }
                )
        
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
        
        transaction_type = transaction_data.get('transaction_type', 'credit')
        actual_amount = amount if transaction_type == 'credit' else -amount
        
        parameters = {
            'id': transaction_id,
            'user_id': transaction_data['user_id'],
            'amount': actual_amount,
            'transaction_type': transaction_type,
            'description': sanitize_string(transaction_data.get('description', ''), max_length=200, allow_empty=True),
            'booking_id': transaction_data.get('booking_id')
        }
        
        try:
            with transaction() as tx:
                result = tx.run(query, parameters)
                record = result.single()
                
                if record:
                    logger.info(f"积分交易成功: transaction_id={transaction_id}, user_id={parameters['user_id']}, amount={actual_amount}")
                    return record
                return None
        except DatabaseException:
            raise
        except Exception as e:
            logger.error(f"积分交易失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_QUERY_ERROR,
                message="积分交易失败",
                original_exception=e
            )

    @staticmethod
    def get_user_transactions(user_id):
        query = """
        MATCH (u:User {id: $user_id})-[:HAD_TRANSACTION]->(t:CreditTransaction)
        RETURN t as transaction
        ORDER BY t.created_at DESC
        """
        results = run_query(query, {'user_id': user_id})
        return [r['transaction'] for r in results]
