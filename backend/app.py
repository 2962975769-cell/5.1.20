from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import config
from utils.errors import AppException, ErrorCode, ERROR_MESSAGES
from utils.logger import logger, log_api_request
from werkzeug.exceptions import HTTPException
import traceback


def create_app(config_name='default'):
    app = Flask(__name__)
    app.config.from_object(config[config_name])
    
    CORS(app, resources={r"/api/*": {"origins": app.config['CORS_ORIGINS']}})
    JWTManager(app)
    
    from api.auth import auth_bp
    from api.skills import skills_bp
    from api.users import users_bp
    from api.matching import matching_bp
    from api.bookings import bookings_bp
    from api.payments import payments_bp
    from api.tasks import tasks_bp
    from api.webrtc import webrtc_bp
    
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(skills_bp, url_prefix='/api/skills')
    app.register_blueprint(users_bp, url_prefix='/api/users')
    app.register_blueprint(matching_bp, url_prefix='/api/matching')
    app.register_blueprint(bookings_bp, url_prefix='/api/bookings')
    app.register_blueprint(payments_bp, url_prefix='/api/payments')
    app.register_blueprint(tasks_bp, url_prefix='/api/tasks')
    app.register_blueprint(webrtc_bp, url_prefix='/api/webrtc')
    
    @app.route('/api/health')
    @log_api_request
    def health_check():
        return jsonify({
            'error_code': ErrorCode.SUCCESS,
            'message': 'Skill Exchange Platform API is running',
            'status': 'healthy'
        }), 200
    
    @app.errorhandler(AppException)
    def handle_app_exception(e):
        logger.warning(
            f"应用异常: error_code={e.error_code}, message={e.message}",
            extra={'extra': {'error_code': e.error_code, 'details': e.details}}
        )
        
        response = {
            'error_code': e.error_code,
            'error': e.message,
            'details': e.details
        }
        
        status_code = 400
        if e.error_code >= ErrorCode.AUTH_ERROR and e.error_code < ErrorCode.RESOURCE_ERROR:
            status_code = 401
        elif e.error_code >= ErrorCode.RESOURCE_ERROR and e.error_code < ErrorCode.BUSINESS_ERROR:
            status_code = 404 if e.error_code == ErrorCode.RESOURCE_NOT_FOUND else 400
        elif e.error_code >= ErrorCode.BUSINESS_ERROR and e.error_code < ErrorCode.DATABASE_ERROR:
            status_code = 409 if e.error_code == ErrorCode.BOOKING_TIME_CONFLICT else 400
        elif e.error_code >= ErrorCode.DATABASE_ERROR:
            status_code = 500
        
        return jsonify(response), status_code
    
    @app.errorhandler(HTTPException)
    def handle_http_exception(e):
        logger.warning(
            f"HTTP异常: {e.code} - {e.description}",
            extra={'extra': {'http_code': e.code}}
        )
        
        error_code = ErrorCode.VALIDATION_ERROR
        if e.code == 401:
            error_code = ErrorCode.AUTH_PERMISSION_DENIED
        elif e.code == 403:
            error_code = ErrorCode.AUTH_PERMISSION_DENIED
        elif e.code == 404:
            error_code = ErrorCode.RESOURCE_NOT_FOUND
        elif e.code == 409:
            error_code = ErrorCode.RESOURCE_CONFLICT
        elif e.code >= 500:
            error_code = ErrorCode.UNKNOWN_ERROR
        
        response = {
            'error_code': error_code,
            'error': e.description,
            'details': {'http_status': e.code}
        }
        
        return jsonify(response), e.code
    
    @app.errorhandler(Exception)
    def handle_generic_exception(e):
        error_id = traceback.format_exc().split('\n')[0][:50] if traceback.format_exc() else 'unknown'
        
        logger.error(
            f"未预期异常: {str(e)}",
            exc_info=True,
            extra={'extra': {'error_id': error_id}}
        )
        
        response = {
            'error_code': ErrorCode.UNKNOWN_ERROR,
            'error': ERROR_MESSAGES.get(ErrorCode.UNKNOWN_ERROR, '系统异常，请稍后重试'),
            'details': {'error_id': error_id}
        }
        
        return jsonify(response), 500
    
    @app.before_request
    def log_request_start():
        if request.path.startswith('/api/') and request.path != '/api/health':
            logger.info(
                f"API请求开始: {request.method} {request.path}",
                extra={'extra': {
                    'method': request.method,
                    'path': request.path,
                    'ip': request.remote_addr,
                    'user_agent': request.user_agent.string if request.user_agent else None
                }}
            )
    
    @app.after_request
    def log_request_end(response):
        if request.path.startswith('/api/') and request.path != '/api/health':
            logger.info(
                f"API请求完成: {request.method} {request.path} - {response.status_code}",
                extra={'extra': {
                    'method': request.method,
                    'path': request.path,
                    'status_code': response.status_code
                }}
            )
        return response
    
    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, host='0.0.0.0', port=5000)
