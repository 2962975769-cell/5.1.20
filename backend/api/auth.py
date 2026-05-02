from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
import bcrypt
from database.models import User
from database.neo4j_conn import transaction
from utils.errors import (
    ValidationException,
    AuthException,
    ResourceException,
    ErrorCode,
    AppException
)
from utils.validators import (
    validate_user_registration,
    validate_email,
    validate_password,
    validate_latitude,
    validate_longitude,
    sanitize_string
)
from utils.logger import logger, log_api_request, log_authentication
from datetime import timedelta

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/register', methods=['POST'])
@log_api_request
def register():
    data = request.get_json() or {}
    
    try:
        validated = validate_user_registration(data)
    except ValidationException as e:
        logger.warning(f"注册参数验证失败: {e.message}")
        raise
    
    if User.get_by_email(validated['email']):
        logger.warning(f"注册失败 - 邮箱已存在: {validated['email']}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_ALREADY_EXISTS,
            message="该邮箱已被注册",
            details={'field': 'email', 'value': validated['email']}
        )
    
    if User.get_by_username(validated['username']):
        logger.warning(f"注册失败 - 用户名已存在: {validated['username']}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_ALREADY_EXISTS,
            message="该用户名已被占用",
            details={'field': 'username', 'value': validated['username']}
        )
    
    password_bytes = validated['password'].encode('utf-8')
    password_hash = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')
    
    user_data = {
        'username': validated['username'],
        'email': validated['email'],
        'password_hash': password_hash,
        'first_name': validated.get('first_name', ''),
        'last_name': validated.get('last_name', ''),
        'phone': validated.get('phone'),
        'bio': validated.get('bio', ''),
        'latitude': validated.get('latitude'),
        'longitude': validated.get('longitude'),
        'location_name': validated.get('location_name', '')
    }
    
    user = User.create(user_data)
    
    if user:
        log_authentication(action='register', user_id=user['id'], success=True)
        
        access_token = create_access_token(
            identity=user['id'],
            expires_delta=timedelta(hours=24)
        )
        
        logger.info(f"用户注册成功: user_id={user['id']}, username={user['username']}")
        
        return jsonify({
            'error_code': ErrorCode.SUCCESS,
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
                'available_credits': user.get('available_credits'),
                'latitude': user.get('latitude'),
                'longitude': user.get('longitude'),
                'location_name': user.get('location_name')
            },
            'access_token': access_token
        }), 201
    
    log_authentication(action='register', user_id=None, success=False)
    logger.error("用户注册失败 - 数据库操作失败")
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="注册失败，请稍后重试"
    )


@auth_bp.route('/login', methods=['POST'])
@log_api_request
def login():
    data = request.get_json() or {}
    
    if not data.get('email') or not data.get('password'):
        logger.warning("登录失败 - 缺少邮箱或密码")
        raise ValidationException(
            message="邮箱和密码不能为空",
            details={'missing_fields': ['email', 'password']}
        )
    
    try:
        email = validate_email(data['email'])
    except ValidationException as e:
        logger.warning(f"登录失败 - 邮箱格式错误: {data.get('email')}")
        raise AuthException(
            error_code=ErrorCode.AUTH_INVALID_CREDENTIALS,
            message="邮箱或密码错误"
        )
    
    user = User.get_by_email(email)
    
    if not user:
        log_authentication(action='login', user_id=None, success=False)
        logger.warning(f"登录失败 - 用户不存在: {email}")
        raise AuthException(
            error_code=ErrorCode.AUTH_INVALID_CREDENTIALS,
            message="邮箱或密码错误"
        )
    
    try:
        password_bytes = data['password'].encode('utf-8')
        stored_hash = user['password_hash'].encode('utf-8')
        
        if not bcrypt.checkpw(password_bytes, stored_hash):
            log_authentication(action='login', user_id=user['id'], success=False)
            logger.warning(f"登录失败 - 密码错误: user_id={user['id']}")
            raise AuthException(
                error_code=ErrorCode.AUTH_INVALID_CREDENTIALS,
                message="邮箱或密码错误"
            )
    except AuthException:
        raise
    except Exception as e:
        logger.error(f"密码验证异常: {str(e)}", exc_info=True)
        raise AuthException(
            error_code=ErrorCode.AUTH_ERROR,
            message="认证失败，请稍后重试"
        )
    
    log_authentication(action='login', user_id=user['id'], success=True)
    
    access_token = create_access_token(
        identity=user['id'],
        expires_delta=timedelta(hours=24)
    )
    
    logger.info(f"用户登录成功: user_id={user['id']}, username={user['username']}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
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
            'review_count': user.get('review_count'),
            'total_credits': user.get('total_credits'),
            'available_credits': user.get('available_credits'),
            'latitude': user.get('latitude'),
            'longitude': user.get('longitude'),
            'location_name': user.get('location_name'),
            'verified': user.get('verified')
        },
        'access_token': access_token
    }), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
@log_api_request
def get_current_user():
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    
    if not user:
        logger.warning(f"获取当前用户失败 - 用户不存在: user_id={user_id}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="用户不存在"
        )
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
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
@log_api_request
def update_current_user():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    
    user = User.get_by_id(user_id)
    if not user:
        logger.warning(f"更新用户失败 - 用户不存在: user_id={user_id}")
        raise ResourceException(
            error_code=ErrorCode.RESOURCE_NOT_FOUND,
            message="用户不存在"
        )
    
    update_data = {}
    allowed_fields = {
        'first_name': {'sanitize': True, 'max_length': 100, 'allow_empty': True},
        'last_name': {'sanitize': True, 'max_length': 100, 'allow_empty': True},
        'phone': {'sanitize': False},
        'avatar_url': {'sanitize': True, 'max_length': 500, 'allow_empty': True},
        'bio': {'sanitize': True, 'max_length': 500, 'allow_empty': True},
        'latitude': {'validate': validate_latitude},
        'longitude': {'validate': validate_longitude},
        'location_name': {'sanitize': True, 'max_length': 200, 'allow_empty': True}
    }
    
    for field, rules in allowed_fields.items():
        if field in data:
            value = data[field]
            try:
                if 'validate' in rules:
                    value = rules['validate'](value)
                elif rules.get('sanitize'):
                    value = sanitize_string(
                        value,
                        max_length=rules.get('max_length'),
                        allow_empty=rules.get('allow_empty', False)
                    )
                update_data[field] = value
            except Exception as e:
                logger.warning(f"更新用户参数验证失败: field={field}, error={str(e)}")
                raise ValidationException(
                    message=f"{field} 格式不正确",
                    details={'field': field, 'value': value}
                )
    
    if 'password' in data and data['password']:
        try:
            password = validate_password(data['password'])
            password_bytes = password.encode('utf-8')
            update_data['password_hash'] = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')
            logger.info(f"用户密码更新: user_id={user_id}")
        except ValidationException:
            raise
    
    if not update_data:
        logger.warning(f"更新用户失败 - 没有可更新的字段: user_id={user_id}")
        raise ValidationException(
            message="没有可更新的字段",
            details={'allowed_fields': list(allowed_fields.keys()) + ['password']}
        )
    
    updated_user = User.update(user_id, update_data)
    
    if updated_user:
        logger.info(f"用户更新成功: user_id={user_id}, fields={list(update_data.keys())}")
        
        return jsonify({
            'error_code': ErrorCode.SUCCESS,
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
    
    logger.error(f"用户更新失败 - 数据库操作: user_id={user_id}")
    
    raise AppException(
        error_code=ErrorCode.DATABASE_ERROR,
        message="更新失败，请稍后重试"
    )


@auth_bp.route('/check-username', methods=['GET'])
def check_username():
    username = request.args.get('username')
    
    if not username or not username.strip():
        raise ValidationException(
            message="用户名不能为空",
            details={'field': 'username'}
        )
    
    username = sanitize_string(username, max_length=50)
    
    if not username:
        raise ValidationException(
            message="用户名格式不正确",
            details={'field': 'username'}
        )
    
    user = User.get_by_username(username)
    
    logger.info(f"用户名检查: username={username}, available={user is None}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
        'available': user is None,
        'username': username
    }), 200


@auth_bp.route('/check-email', methods=['GET'])
def check_email():
    email = request.args.get('email')
    
    if not email or not email.strip():
        raise ValidationException(
            message="邮箱不能为空",
            details={'field': 'email'}
        )
    
    try:
        email = validate_email(email)
    except ValidationException:
        raise
    
    user = User.get_by_email(email)
    
    logger.info(f"邮箱检查: email={email}, available={user is None}")
    
    return jsonify({
        'error_code': ErrorCode.SUCCESS,
        'available': user is None,
        'email': email
    }), 200
