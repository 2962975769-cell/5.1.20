from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import (
    Booking, User, Skill, SkillRequest, Review, CreditTransaction
)
from database.neo4j_conn import transaction, run_query, run_query_single
from utils.errors import (
    ValidationException,
    AuthException,
    ResourceException,
    BusinessException,
    ErrorCode,
    AppException
)
from utils.validators import (
    validate_booking,
    validate_time_range,
    validate_positive_amount,
    validate_datetime,
    sanitize_string
)
from utils.logger import logger, log_api_request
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
@log_api_request
def get_user_time_slots(user_id):
    user = User.get_by_id(user_id)
    if not user:
        logger.warning(f"获取时间槽失败 - 用户不存在: user_id={user_id}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="用户不存在",
            details={'user_id': user_id}
        )
    
    date_param = request.args.get('date')
    if date_param:
        try:
            date = datetime.fromisoformat(date_param)
        except Exception as e:
            logger.warning(f"获取时间槽失败 - 日期格式错误: {date_param}")
            raise ValidationException(
                message="日期格式不正确",
                details={'field': 'date', 'value': date_param}
            )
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
    
    try:
        results = run_query(query, {
            'user_id': user_id,
            'day_start': day_start_ms,
            'day_end': day_end_ms
        })
    except Exception as e:
        logger.error(f"获取时间槽数据库查询失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取时间槽失败"
        )
    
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
    
    logger.info(f"获取时间槽成功: user_id={user_id}, date={date.date().isoformat()}, booked_count={len(booked_slots)}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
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
@log_api_request
def check_conflict():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    
    if not all(key in data for key in ['start_time', 'end_time']):
        raise ValidationException(
            message="开始时间和结束时间不能为空",
            details={'missing_fields': ['start_time', 'end_time']}
        )
    
    try:
        time_range = validate_time_range(data['start_time'], data['end_time'])
    except ValidationException:
        raise
    
    booking_id = data.get('booking_id')
    
    try:
        conflicts = Booking.get_time_slot_conflicts(
            user_id=user_id,
            start_time=time_range['start_time'],
            end_time=time_range['end_time'],
            booking_id=booking_id
        )
    except Exception as e:
        logger.error(f"检查时间冲突失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="检查时间冲突失败"
        )
    
    logger.info(f"检查时间冲突: user_id={user_id}, has_conflict={len(conflicts) > 0}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
        'has_conflict': len(conflicts) > 0,
        'conflicts': conflicts
    }), 200


@bookings_bp.route('/', methods=['POST'])
@jwt_required()
@log_api_request
def create_booking():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    
    required_fields = ['provider_id', 'skill_id', 'start_time', 'end_time', 'hourly_rate']
    missing = [f for f in required_fields if f not in data]
    if missing:
        raise ValidationException(
            message=f"缺少必填字段: {', '.join(missing)}",
            details={'missing_fields': missing}
        )
    
    if data['provider_id'] == user_id:
        raise BusinessException(
            error_code=ErrorCode.VALIDATION_ERROR,
            message="不能为自己预约服务",
            details={'provider_id': data['provider_id'], 'client_id': user_id}
        )
    
    provider = User.get_by_id(data['provider_id'])
    if not provider:
        logger.warning(f"创建预约失败 - 服务提供者不存在: provider_id={data['provider_id']}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="服务提供者不存在",
            details={'provider_id': data['provider_id']}
        )
    
    skill = Skill.get_by_id(data['skill_id'])
    if not skill:
        logger.warning(f"创建预约失败 - 技能不存在: skill_id={data['skill_id']}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="技能不存在",
            details={'skill_id': data['skill_id']}
        )
    
    try:
        time_range = validate_time_range(data['start_time'], data['end_time'])
        hourly_rate = validate_positive_amount(data['hourly_rate'], allow_zero=True)
    except ValidationException:
        raise
    
    total_amount = round(
        (time_range['duration_minutes'] / 60) * hourly_rate,
        2
    )
    
    booking_data = {
        'client_id': user_id,
        'provider_id': data['provider_id'],
        'skill_id': data['skill_id'],
        'request_id': data.get('request_id'),
        'start_time': time_range['start_time'],
        'end_time': time_range['end_time'],
        'duration_minutes': time_range['duration_minutes'],
        'hourly_rate': hourly_rate,
        'total_amount': total_amount
    }
    
    try:
        booking = Booking.create(booking_data)
    except BusinessException as e:
        logger.warning(f"创建预约失败 - 业务异常: {e.message}")
        raise
    except Exception as e:
        logger.error(f"创建预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="创建预约失败"
        )
    
    if booking:
        logger.info(f"预约创建成功: booking_id={booking['id']}, client_id={user_id}, provider_id={data['provider_id']}")
        
        return jsonify({
            'error_code': ErrorCode.SUCCESS,
            'message': 'Booking created successfully',
            'booking': booking
        }), 201
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="创建预约失败，请稍后重试"
    )


@bookings_bp.route('/<booking_id>', methods=['GET'])
@jwt_required()
@log_api_request
def get_booking(booking_id):
    user_id = get_jwt_identity()
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        logger.warning(f"获取预约失败 - 预约不存在: booking_id={booking_id}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    skill = result.get('skill')
    
    if not client or not provider:
        logger.error(f"预约数据异常: booking_id={booking_id}")
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    if client['id'] != user_id and provider['id'] != user_id:
        logger.warning(f"获取预约失败 - 无权限: user_id={user_id}, booking_id={booking_id}")
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="无权限访问此预约"
        )
    
    logger.info(f"获取预约成功: booking_id={booking_id}, user_id={user_id}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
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
@log_api_request
def get_my_bookings():
    user_id = get_jwt_identity()
    role = request.args.get('role', 'client')
    status = request.args.get('status')
    
    if role not in ['client', 'provider']:
        raise ValidationException(
            message="角色参数不正确",
            details={'field': 'role', 'value': role, 'allowed': ['client', 'provider']}
        )
    
    try:
        bookings = Booking.get_user_bookings(user_id, role, status)
    except Exception as e:
        logger.error(f"获取用户预约列表失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约列表失败"
        )
    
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
                'id': other_party['id'] if other_party else None,
                'username': other_party['username'] if other_party else None,
                'first_name': other_party.get('first_name') if other_party else None,
                'last_name': other_party.get('last_name') if other_party else None,
                'avatar_url': other_party.get('avatar_url') if other_party else None,
                'rating': other_party.get('rating') if other_party else None
            } if other_party else None,
            'skill': skill
        })
    
    logger.info(f"获取用户预约列表成功: user_id={user_id}, role={role}, count={len(formatted_bookings)}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
        'bookings': formatted_bookings,
        'role': role,
        'status': status
    }), 200


@bookings_bp.route('/<booking_id>/negotiate', methods=['POST'])
@jwt_required()
@log_api_request
def negotiate_booking(booking_id):
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if not client or not provider:
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    if client['id'] != user_id and provider['id'] != user_id:
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="无权限操作此预约"
        )
    
    if booking['status'] != 'pending':
        raise BusinessException(
            error_code=ErrorCode.INVALID_BOOKING_STATUS,
            message="只能协商待确认的预约",
            details={'current_status': booking['status']}
        )
    
    if 'price' not in data:
        raise ValidationException(
            message="协商价格不能为空",
            details={'field': 'price'}
        )
    
    try:
        new_price = validate_positive_amount(data['price'], allow_zero=False)
    except ValidationException:
        raise
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.negotiation_price = $new_price,
        b.negotiation_status = $negotiation_status,
        b.updated_at = timestamp()
    RETURN b
    """
    
    negotiation_status = 'pending_provider' if client['id'] == user_id else 'pending_client'
    
    try:
        with transaction() as tx:
            updated_result = tx.run(update_query, {
                'booking_id': booking_id,
                'new_price': new_price,
                'negotiation_status': negotiation_status
            })
            record = updated_result.single()
            
            if record:
                logger.info(f"预约协商更新成功: booking_id={booking_id}, user_id={user_id}, new_price={new_price}")
                
                return jsonify({
                    'error_code': ErrorCode.SUCCESS,
                    'message': 'Negotiation updated',
                    'booking': record['b']
                }), 200
    except Exception as e:
        logger.error(f"更新协商价格失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="更新协商价格失败"
        )
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="更新协商价格失败，请稍后重试"
    )


@bookings_bp.route('/<booking_id>/accept', methods=['POST'])
@jwt_required()
@log_api_request
def accept_booking(booking_id):
    user_id = get_jwt_identity()
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if not provider:
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    if provider['id'] != user_id:
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="只有服务提供者可以接受预约"
        )
    
    if booking['status'] != 'pending':
        raise BusinessException(
            error_code=ErrorCode.INVALID_BOOKING_STATUS,
            message="只能接受待确认的预约",
            details={'current_status': booking['status']}
        )
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'confirmed',
        b.updated_at = timestamp()
    RETURN b
    """
    
    try:
        with transaction() as tx:
            updated_result = tx.run(update_query, {'booking_id': booking_id})
            record = updated_result.single()
            
            if record:
                logger.info(f"预约已接受: booking_id={booking_id}, provider_id={user_id}")
                
                return jsonify({
                    'error_code': ErrorCode.SUCCESS,
                    'message': 'Booking accepted successfully',
                    'booking': record['b']
                }), 200
    except Exception as e:
        logger.error(f"接受预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="接受预约失败"
        )
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="接受预约失败，请稍后重试"
    )


@bookings_bp.route('/<booking_id>/cancel', methods=['POST'])
@jwt_required()
@log_api_request
def cancel_booking(booking_id):
    user_id = get_jwt_identity()
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if not client or not provider:
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    if client['id'] != user_id and provider['id'] != user_id:
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="无权限取消此预约"
        )
    
    if booking['status'] in ['completed', 'cancelled']:
        raise BusinessException(
            error_code=ErrorCode.INVALID_BOOKING_STATUS,
            message="此预约状态不允许取消",
            details={'current_status': booking['status']}
        )
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'cancelled',
        b.updated_at = timestamp()
    RETURN b
    """
    
    try:
        with transaction() as tx:
            updated_result = tx.run(update_query, {'booking_id': booking_id})
            record = updated_result.single()
            
            if record:
                logger.info(f"预约已取消: booking_id={booking_id}, user_id={user_id}")
                
                return jsonify({
                    'error_code': ErrorCode.SUCCESS,
                    'message': 'Booking cancelled successfully',
                    'booking': record['b']
                }), 200
    except Exception as e:
        logger.error(f"取消预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="取消预约失败"
        )
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="取消预约失败，请稍后重试"
    )


@bookings_bp.route('/<booking_id>/complete', methods=['POST'])
@jwt_required()
@log_api_request
def complete_booking(booking_id):
    user_id = get_jwt_identity()
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if not client or not provider:
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    if client['id'] != user_id:
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="只有客户可以完成预约"
        )
    
    if booking['status'] != 'confirmed':
        raise BusinessException(
            error_code=ErrorCode.INVALID_BOOKING_STATUS,
            message="只能完成已确认的预约",
            details={'current_status': booking['status']}
        )
    
    update_query = """
    MATCH (b:Booking {id: $booking_id})
    SET b.status = 'completed',
        b.updated_at = timestamp()
    RETURN b
    """
    
    total_amount = booking.get('total_amount', 0)
    credits_earned = 0
    
    try:
        with transaction() as tx:
            updated_result = tx.run(update_query, {'booking_id': booking_id})
            record = updated_result.single()
            
            if record:
                if total_amount > 0:
                    credit_amount = int(total_amount)
                    credits_earned = credit_amount
                    
                    credit_transaction_query = """
                    CREATE (t:CreditTransaction {
                        id: $transaction_id,
                        amount: $amount,
                        transaction_type: 'credit',
                        description: $description,
                        created_at: timestamp(),
                        booking_id: $booking_id
                    })
                    WITH t
                    MATCH (u:User {id: $user_id})
                    CREATE (u)-[:HAD_TRANSACTION {created_at: timestamp()}]->(t)
                    SET u.available_credits = u.available_credits + $amount,
                        u.total_credits = u.total_credits + $amount
                    RETURN t, u
                    """
                    
                    import uuid
                    transaction_id = str(uuid.uuid4())
                    
                    tx.run(credit_transaction_query, {
                        'transaction_id': transaction_id,
                        'user_id': provider['id'],
                        'amount': credit_amount,
                        'description': f'Earnings from booking #{booking_id}',
                        'booking_id': booking_id
                    })
                    
                    logger.info(f"积分已发放: provider_id={provider['id']}, amount={credit_amount}, booking_id={booking_id}")
                
                logger.info(f"预约已完成: booking_id={booking_id}, client_id={user_id}")
                
                return jsonify({
                    'error_code': ErrorCode.SUCCESS,
                    'message': 'Booking completed successfully',
                    'booking': record['b'],
                    'credits_earned': credits_earned
                }), 200
    except Exception as e:
        logger.error(f"完成预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="完成预约失败"
        )
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="完成预约失败，请稍后重试"
    )


@bookings_bp.route('/<booking_id>/review', methods=['POST'])
@jwt_required()
@log_api_request
def add_review(booking_id):
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    
    try:
        result = Booking.get_by_id(booking_id)
    except Exception as e:
        logger.error(f"获取预约失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="获取预约失败"
        )
    
    if not result:
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="预约不存在",
            details={'booking_id': booking_id}
        )
    
    booking = result['booking']
    client = result.get('client')
    provider = result.get('provider')
    
    if booking['status'] != 'completed':
        raise BusinessException(
            error_code=ErrorCode.INVALID_BOOKING_STATUS,
            message="只能评价已完成的预约",
            details={'current_status': booking['status']}
        )
    
    reviewee_id = None
    if client and client['id'] == user_id:
        reviewee_id = provider['id'] if provider else None
    elif provider and provider['id'] == user_id:
        reviewee_id = client['id'] if client else None
    else:
        raise AuthException(
            error_code=ErrorCode.AUTH_PERMISSION_DENIED,
            message="无权限评价此预约"
        )
    
    if not reviewee_id:
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="预约数据异常"
        )
    
    check_query = """
    MATCH (b:Booking {id: $booking_id})<-[:FOR_BOOKING]-(r:Review)
    RETURN r
    """
    
    try:
        existing_review = run_query_single(check_query, {'booking_id': booking_id})
    except Exception as e:
        logger.error(f"检查已有评价失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="检查评价失败"
        )
    
    if existing_review:
        raise BusinessException(
            error_code=ErrorCode.RESOURCE_CONFLICT,
            message="此预约已有评价",
            details={'booking_id': booking_id}
        )
    
    if 'rating' not in data or not (1 <= data['rating'] <= 5):
        raise ValidationException(
            message="评分必须在1-5之间",
            details={'field': 'rating', 'value': data.get('rating')}
        )
    
    review_data = {
        'reviewer_id': user_id,
        'reviewee_id': reviewee_id,
        'booking_id': booking_id,
        'rating': data['rating'],
        'comment': data.get('comment', '')
    }
    
    try:
        review = Review.create(review_data)
    except Exception as e:
        logger.error(f"创建评价失败: {str(e)}", exc_info=True)
        raise AppException(
            error_code=ErrorCode.DATABASE_ERROR,
            message="创建评价失败"
        )
    
    if review:
        logger.info(f"评价创建成功: review_id={review.get('id')}, booking_id={booking_id}")
        
        return jsonify({
            'error_code': ErrorCode.SUCCESS,
            'message': 'Review added successfully',
            'review': review
        }), 201
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="创建评价失败，请稍后重试"
    )
