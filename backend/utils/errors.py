class ErrorCode:
    SUCCESS = 0
    
    VALIDATION_ERROR = 1000
    INVALID_EMAIL = 1001
    INVALID_PASSWORD = 1002
    INVALID_USERNAME = 1003
    INVALID_PHONE = 1004
    INVALID_LATITUDE = 1005
    INVALID_LONGITUDE = 1006
    INVALID_AMOUNT = 1007
    INVALID_DATE = 1008
    MISSING_REQUIRED_FIELD = 1009
    
    AUTH_ERROR = 2000
    AUTH_INVALID_CREDENTIALS = 2001
    AUTH_TOKEN_EXPIRED = 2002
    AUTH_TOKEN_INVALID = 2003
    AUTH_PERMISSION_DENIED = 2004
    AUTH_NOT_LOGGED_IN = 2005
    
    RESOURCE_ERROR = 3000
    RESOURCE_NOT_FOUND = 3001
    RESOURCE_ALREADY_EXISTS = 3002
    RESOURCE_CONFLICT = 3003
    RESOURCE_EXPIRED = 3004
    
    BUSINESS_ERROR = 4000
    BOOKING_TIME_CONFLICT = 4001
    INSUFFICIENT_CREDITS = 4002
    INVALID_BOOKING_STATUS = 4003
    SKILL_NOT_AVAILABLE = 4004
    MAX_COLLABORATORS_REACHED = 4005
    
    DATABASE_ERROR = 5000
    DATABASE_CONNECTION_ERROR = 5001
    DATABASE_QUERY_ERROR = 5002
    DATABASE_TRANSACTION_ERROR = 5003
    DATABASE_CONSTRAINT_ERROR = 5004
    
    EXTERNAL_SERVICE_ERROR = 6000
    STRIPE_ERROR = 6001
    GEOCODING_ERROR = 6002
    WEBRTC_ERROR = 6003
    
    UNKNOWN_ERROR = 9999


ERROR_MESSAGES = {
    ErrorCode.SUCCESS: '操作成功',
    
    ErrorCode.VALIDATION_ERROR: '参数验证失败',
    ErrorCode.INVALID_EMAIL: '邮箱格式不正确',
    ErrorCode.INVALID_PASSWORD: '密码长度至少需要6个字符',
    ErrorCode.INVALID_USERNAME: '用户名格式不正确，需要3-50个字符',
    ErrorCode.INVALID_PHONE: '电话号码格式不正确',
    ErrorCode.INVALID_LATITUDE: '纬度值必须在-90到90之间',
    ErrorCode.INVALID_LONGITUDE: '经度值必须在-180到180之间',
    ErrorCode.INVALID_AMOUNT: '金额必须为正数',
    ErrorCode.INVALID_DATE: '日期格式不正确或已过期',
    ErrorCode.MISSING_REQUIRED_FIELD: '缺少必填字段',
    
    ErrorCode.AUTH_ERROR: '认证失败',
    ErrorCode.AUTH_INVALID_CREDENTIALS: '邮箱或密码错误',
    ErrorCode.AUTH_TOKEN_EXPIRED: '登录已过期，请重新登录',
    ErrorCode.AUTH_TOKEN_INVALID: '无效的认证令牌',
    ErrorCode.AUTH_PERMISSION_DENIED: '无权限执行此操作',
    ErrorCode.AUTH_NOT_LOGGED_IN: '请先登录',
    
    ErrorCode.RESOURCE_ERROR: '资源操作失败',
    ErrorCode.RESOURCE_NOT_FOUND: '请求的资源不存在',
    ErrorCode.RESOURCE_ALREADY_EXISTS: '资源已存在',
    ErrorCode.RESOURCE_CONFLICT: '资源冲突',
    ErrorCode.RESOURCE_EXPIRED: '资源已过期',
    
    ErrorCode.BUSINESS_ERROR: '业务逻辑错误',
    ErrorCode.BOOKING_TIME_CONFLICT: '时间槽与已有预约冲突',
    ErrorCode.INSUFFICIENT_CREDITS: '积分不足',
    ErrorCode.INVALID_BOOKING_STATUS: '预约状态无效',
    ErrorCode.SKILL_NOT_AVAILABLE: '该技能当前不可用',
    ErrorCode.MAX_COLLABORATORS_REACHED: '已达到最大合作者数量',
    
    ErrorCode.DATABASE_ERROR: '数据库操作失败',
    ErrorCode.DATABASE_CONNECTION_ERROR: '数据库连接失败',
    ErrorCode.DATABASE_QUERY_ERROR: '数据库查询失败',
    ErrorCode.DATABASE_TRANSACTION_ERROR: '数据库事务执行失败',
    ErrorCode.DATABASE_CONSTRAINT_ERROR: '数据库约束违反',
    
    ErrorCode.EXTERNAL_SERVICE_ERROR: '外部服务调用失败',
    ErrorCode.STRIPE_ERROR: '支付服务异常',
    ErrorCode.GEOCODING_ERROR: '地理编码服务异常',
    ErrorCode.WEBRTC_ERROR: '视频通话服务异常',
    
    ErrorCode.UNKNOWN_ERROR: '系统异常，请稍后重试',
}


class AppException(Exception):
    def __init__(self, error_code, message=None, details=None):
        self.error_code = error_code
        self.message = message or ERROR_MESSAGES.get(error_code, '未知错误')
        self.details = details or {}
        super().__init__(self.message)
    
    def to_dict(self):
        return {
            'error_code': self.error_code,
            'error': self.message,
            'details': self.details
        }


class ValidationException(AppException):
    def __init__(self, message=None, details=None):
        super().__init__(ErrorCode.VALIDATION_ERROR, message, details)


class AuthException(AppException):
    def __init__(self, error_code=ErrorCode.AUTH_ERROR, message=None, details=None):
        super().__init__(error_code, message, details)


class ResourceException(AppException):
    def __init__(self, error_code=ErrorCode.RESOURCE_ERROR, message=None, details=None):
        super().__init__(error_code, message, details)


class BusinessException(AppException):
    def __init__(self, error_code=ErrorCode.BUSINESS_ERROR, message=None, details=None):
        super().__init__(error_code, message, details)


class DatabaseException(AppException):
    def __init__(self, error_code=ErrorCode.DATABASE_ERROR, message=None, details=None, original_exception=None):
        super().__init__(error_code, message, details)
        self.original_exception = original_exception


class ExternalServiceException(AppException):
    def __init__(self, error_code=ErrorCode.EXTERNAL_SERVICE_ERROR, message=None, details=None):
        super().__init__(error_code, message, details)
