import re
from datetime import datetime
from .errors import (
    ValidationException,
    ErrorCode,
)


def sanitize_string(value, max_length=None, allow_empty=False):
    if value is None:
        return '' if allow_empty else None
    
    value = str(value).strip()
    
    value = re.sub(r'[\x00-\x1f\x7f]', '', value)
    
    if max_length and len(value) > max_length:
        value = value[:max_length]
    
    if not value and not allow_empty:
        return None
    
    return value


def validate_email(email):
    if email is None:
        raise ValidationException(
            message='邮箱不能为空',
            details={'field': 'email'}
        )
    
    email = sanitize_string(email)
    if not email:
        raise ValidationException(
            error_code=ErrorCode.INVALID_EMAIL,
            details={'field': 'email', 'value': email}
        )
    
    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_pattern, email):
        raise ValidationException(
            error_code=ErrorCode.INVALID_EMAIL,
            details={'field': 'email', 'value': email}
        )
    
    if len(email) > 255:
        raise ValidationException(
            message='邮箱地址过长',
            details={'field': 'email', 'max_length': 255}
        )
    
    return email.lower()


def validate_password(password, allow_empty=False):
    if allow_empty and (password is None or password == ''):
        return None
    
    if password is None:
        raise ValidationException(
            message='密码不能为空',
            details={'field': 'password'}
        )
    
    password = str(password)
    
    if len(password) < 6:
        raise ValidationException(
            error_code=ErrorCode.INVALID_PASSWORD,
            details={'field': 'password', 'min_length': 6}
        )
    
    if len(password) > 256:
        raise ValidationException(
            message='密码过长',
            details={'field': 'password', 'max_length': 256}
        )
    
    return password


def validate_username(username):
    if username is None:
        raise ValidationException(
            message='用户名不能为空',
            details={'field': 'username'}
        )
    
    username = sanitize_string(username)
    if not username:
        raise ValidationException(
            error_code=ErrorCode.INVALID_USERNAME,
            details={'field': 'username'}
        )
    
    if len(username) < 3:
        raise ValidationException(
            error_code=ErrorCode.INVALID_USERNAME,
            details={'field': 'username', 'min_length': 3}
        )
    
    if len(username) > 50:
        raise ValidationException(
            error_code=ErrorCode.INVALID_USERNAME,
            details={'field': 'username', 'max_length': 50}
        )
    
    username_pattern = r'^[a-zA-Z0-9_\u4e00-\u9fa5]+$'
    if not re.match(username_pattern, username):
        raise ValidationException(
            message='用户名只能包含字母、数字、下划线和中文',
            details={'field': 'username', 'value': username}
        )
    
    return username


def validate_phone(phone, allow_empty=False):
    if allow_empty and (phone is None or phone == ''):
        return None
    
    if phone is None:
        return None
    
    phone = sanitize_string(phone, allow_empty=True)
    if not phone:
        return None
    
    phone = re.sub(r'[\s\-()]', '', phone)
    
    if len(phone) < 7 or len(phone) > 20:
        raise ValidationException(
            error_code=ErrorCode.INVALID_PHONE,
            details={'field': 'phone', 'value': phone}
        )
    
    phone_pattern = r'^\+?[0-9]+$'
    if not re.match(phone_pattern, phone):
        raise ValidationException(
            error_code=ErrorCode.INVALID_PHONE,
            details={'field': 'phone', 'value': phone}
        )
    
    return phone


def validate_latitude(lat):
    if lat is None:
        return None
    
    try:
        lat = float(lat)
    except (TypeError, ValueError):
        raise ValidationException(
            error_code=ErrorCode.INVALID_LATITUDE,
            details={'field': 'latitude', 'value': lat}
        )
    
    if lat < -90.0 or lat > 90.0:
        raise ValidationException(
            error_code=ErrorCode.INVALID_LATITUDE,
            details={'field': 'latitude', 'value': lat, 'min': -90.0, 'max': 90.0}
        )
    
    return round(lat, 8)


def validate_longitude(lon):
    if lon is None:
        return None
    
    try:
        lon = float(lon)
    except (TypeError, ValueError):
        raise ValidationException(
            error_code=ErrorCode.INVALID_LONGITUDE,
            details={'field': 'longitude', 'value': lon}
        )
    
    if lon < -180.0 or lon > 180.0:
        raise ValidationException(
            error_code=ErrorCode.INVALID_LONGITUDE,
            details={'field': 'longitude', 'value': lon, 'min': -180.0, 'max': 180.0}
        )
    
    return round(lon, 8)


def validate_location(latitude, longitude, location_name=None):
    valid_lat = validate_latitude(latitude)
    valid_lon = validate_longitude(longitude)
    valid_name = sanitize_string(location_name, max_length=200, allow_empty=True)
    
    if (valid_lat is None) != (valid_lon is None):
        raise ValidationException(
            message='纬度和经度必须同时提供或同时为空',
            details={'latitude': valid_lat, 'longitude': valid_lon}
        )
    
    return {
        'latitude': valid_lat,
        'longitude': valid_lon,
        'location_name': valid_name
    }


def validate_positive_amount(amount, allow_zero=False):
    if amount is None:
        raise ValidationException(
            error_code=ErrorCode.INVALID_AMOUNT,
            details={'field': 'amount'}
        )
    
    try:
        amount = float(amount)
    except (TypeError, ValueError):
        raise ValidationException(
            error_code=ErrorCode.INVALID_AMOUNT,
            details={'field': 'amount', 'value': amount}
        )
    
    if allow_zero:
        if amount < 0:
            raise ValidationException(
                error_code=ErrorCode.INVALID_AMOUNT,
                details={'field': 'amount', 'value': amount, 'min': 0}
            )
    else:
        if amount <= 0:
            raise ValidationException(
                error_code=ErrorCode.INVALID_AMOUNT,
                details={'field': 'amount', 'value': amount, 'min': 0}
            )
    
    return round(amount, 2)


def validate_datetime(timestamp, allow_future=True, allow_past=True):
    if timestamp is None:
        raise ValidationException(
            error_code=ErrorCode.INVALID_DATE,
            details={'field': 'datetime'}
        )
    
    if isinstance(timestamp, (int, float)):
        dt = datetime.fromtimestamp(timestamp / 1000)
    elif isinstance(timestamp, str):
        try:
            if timestamp.isdigit():
                dt = datetime.fromtimestamp(int(timestamp) / 1000)
            else:
                dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
        except (ValueError, OSError):
            raise ValidationException(
                error_code=ErrorCode.INVALID_DATE,
                details={'field': 'datetime', 'value': timestamp}
            )
    else:
        raise ValidationException(
            error_code=ErrorCode.INVALID_DATE,
            details={'field': 'datetime', 'value': timestamp}
        )
    
    now = datetime.now()
    
    if not allow_future and dt > now:
        raise ValidationException(
            message='日期不能是未来时间',
            details={'field': 'datetime', 'value': dt.isoformat()}
        )
    
    if not allow_past and dt < now:
        raise ValidationException(
            message='日期已过期',
            details={'field': 'datetime', 'value': dt.isoformat()}
        )
    
    return int(dt.timestamp() * 1000)


def validate_time_range(start_time, end_time):
    start = validate_datetime(start_time, allow_future=True)
    end = validate_datetime(end_time, allow_future=True)
    
    if start >= end:
        raise ValidationException(
            message='结束时间必须晚于开始时间',
            details={'start_time': start, 'end_time': end}
        )
    
    duration_ms = end - start
    if duration_ms < 60000:
        raise ValidationException(
            message='时间间隔至少需要1分钟',
            details={'duration_minutes': duration_ms / 60000}
        )
    
    if duration_ms > 86400000 * 7:
        raise ValidationException(
            message='时间间隔不能超过7天',
            details={'duration_days': duration_ms / 86400000}
        )
    
    return {
        'start_time': start,
        'end_time': end,
        'duration_minutes': int(duration_ms / 60000)
    }


def validate_tags(tags, max_tags=20, max_tag_length=50):
    if tags is None:
        return []
    
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(',') if t.strip()]
    elif not isinstance(tags, list):
        raise ValidationException(
            message='标签格式不正确',
            details={'field': 'tags', 'value': tags}
        )
    
    validated_tags = []
    for tag in tags:
        tag = sanitize_string(tag, max_length=max_tag_length, allow_empty=False)
        if tag and tag not in validated_tags:
            validated_tags.append(tag)
    
    if len(validated_tags) > max_tags:
        raise ValidationException(
            message=f'标签数量不能超过{max_tags}个',
            details={'field': 'tags', 'count': len(validated_tags), 'max': max_tags}
        )
    
    return validated_tags


def validate_user_registration(data):
    validated = {}
    
    validated['username'] = validate_username(data.get('username'))
    validated['email'] = validate_email(data.get('email'))
    validated['password'] = validate_password(data.get('password'))
    
    validated['first_name'] = sanitize_string(data.get('first_name'), max_length=100, allow_empty=True)
    validated['last_name'] = sanitize_string(data.get('last_name'), max_length=100, allow_empty=True)
    validated['phone'] = validate_phone(data.get('phone'), allow_empty=True)
    validated['bio'] = sanitize_string(data.get('bio'), max_length=500, allow_empty=True)
    
    location = validate_location(
        data.get('latitude'),
        data.get('longitude'),
        data.get('location_name')
    )
    validated.update(location)
    
    return validated


def validate_skill_request(data):
    validated = {}
    
    validated['title'] = sanitize_string(data.get('title'), max_length=200)
    if not validated['title']:
        raise ValidationException(
            message='标题不能为空',
            details={'field': 'title'}
        )
    
    validated['description'] = sanitize_string(data.get('description'), max_length=2000)
    if not validated['description']:
        raise ValidationException(
            message='描述不能为空',
            details={'field': 'description'}
        )
    
    validated['category'] = sanitize_string(data.get('category'), max_length=100)
    if not validated['category']:
        raise ValidationException(
            message='分类不能为空',
            details={'field': 'category'}
        )
    
    validated['tags'] = validate_tags(data.get('tags'))
    
    if data.get('budget_min') is not None:
        validated['budget_min'] = validate_positive_amount(data['budget_min'], allow_zero=True)
    
    if data.get('budget_max') is not None:
        validated['budget_max'] = validate_positive_amount(data['budget_max'], allow_zero=True)
    
    if validated.get('budget_min') is not None and validated.get('budget_max') is not None:
        if validated['budget_min'] > validated['budget_max']:
            raise ValidationException(
                message='最低预算不能高于最高预算',
                details={'budget_min': validated['budget_min'], 'budget_max': validated['budget_max']}
            )
    
    urgency = data.get('urgency', 'normal')
    if urgency not in ['normal', 'high', 'urgent']:
        urgency = 'normal'
    validated['urgency'] = urgency
    
    validated['is_crowdsourced'] = bool(data.get('is_crowdsourced', False))
    
    max_collaborators = data.get('max_collaborators', 1)
    try:
        max_collaborators = int(max_collaborators)
        if max_collaborators < 1:
            max_collaborators = 1
        if max_collaborators > 20:
            max_collaborators = 20
    except (TypeError, ValueError):
        max_collaborators = 1
    validated['max_collaborators'] = max_collaborators
    
    location = validate_location(
        data.get('latitude'),
        data.get('longitude'),
        data.get('location_name')
    )
    validated.update(location)
    
    return validated


def validate_booking(data):
    validated = {}
    
    validated['provider_id'] = sanitize_string(data.get('provider_id'), max_length=100)
    if not validated['provider_id']:
        raise ValidationException(
            message='服务提供者ID不能为空',
            details={'field': 'provider_id'}
        )
    
    validated['skill_id'] = sanitize_string(data.get('skill_id'), max_length=100)
    if not validated['skill_id']:
        raise ValidationException(
            message='技能ID不能为空',
            details={'field': 'skill_id'}
        )
    
    time_range = validate_time_range(data.get('start_time'), data.get('end_time'))
    validated.update(time_range)
    
    if data.get('hourly_rate') is not None:
        validated['hourly_rate'] = validate_positive_amount(data['hourly_rate'])
    else:
        validated['hourly_rate'] = 0
    
    validated['total_amount'] = round(
        (validated['duration_minutes'] / 60) * validated['hourly_rate'],
        2
    )
    
    validated['request_id'] = sanitize_string(data.get('request_id'), max_length=100, allow_empty=True)
    
    return validated


def validate_required_fields(data, required_fields):
    missing = []
    for field in required_fields:
        if data.get(field) is None or data.get(field) == '':
            missing.append(field)
    
    if missing:
        raise ValidationException(
            error_code=ErrorCode.MISSING_REQUIRED_FIELD,
            message=f'缺少必填字段: {", ".join(missing)}',
            details={'missing_fields': missing}
        )
