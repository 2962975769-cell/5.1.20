from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import config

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
    def health_check():
        return {'status': 'healthy', 'message': 'Skill Exchange Platform API is running'}
    
    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, host='0.0.0.0', port=5000)
