import logging
import sys
import traceback
from datetime import datetime
from flask import has_request_context, request
from functools import wraps


class StructuredFormatter(logging.Formatter):
    def format(self, record):
        log_entry = {
            'timestamp': datetime.utcnow().isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
        }
        
        if has_request_context():
            try:
                log_entry['request'] = {
                    'method': request.method,
                    'path': request.path,
                    'ip': request.remote_addr,
                    'user_agent': request.user_agent.string if request.user_agent else None,
                }
            except:
                pass
        
        if record.exc_info:
            log_entry['exception'] = {
                'type': record.exc_info[0].__name__,
                'message': str(record.exc_info[1]),
                'traceback': traceback.format_exception(*record.exc_info)
            }
        
        if hasattr(record, 'extra'):
            log_entry['extra'] = record.extra
        
        return str(log_entry)


def setup_logger(name='skill_exchange', level=logging.INFO):
    logger = logging.getLogger(name)
    logger.setLevel(level)
    
    if logger.handlers:
        return logger
    
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(level)
    
    console_formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    console_handler.setFormatter(console_formatter)
    
    logger.addHandler(console_handler)
    
    return logger


logger = setup_logger()


def log_operation(operation_name):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            extra = {
                'operation': operation_name,
                'args': str(args)[:500] if args else None,
            }
            logger.info(f"开始执行操作: {operation_name}", extra={'extra': extra})
            
            try:
                result = func(*args, **kwargs)
                logger.info(f"操作执行成功: {operation_name}", extra={'extra': extra})
                return result
            except Exception as e:
                logger.error(
                    f"操作执行失败: {operation_name}", 
                    extra={'extra': {**extra, 'error': str(e)}},
                    exc_info=True
                )
                raise
        return wrapper
    return decorator


def log_api_request(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        if has_request_context():
            extra = {
                'method': request.method,
                'path': request.path,
                'endpoint': request.endpoint,
            }
            logger.info(f"API请求开始: {request.method} {request.path}", extra={'extra': extra})
        
        try:
            response = func(*args, **kwargs)
            
            if has_request_context():
                status_code = response.status_code if hasattr(response, 'status_code') else 200
                logger.info(
                    f"API请求完成: {request.method} {request.path} - {status_code}",
                    extra={'extra': {**extra, 'status_code': status_code}}
                )
            
            return response
        except Exception as e:
            if has_request_context():
                logger.error(
                    f"API请求异常: {request.method} {request.path}",
                    extra={'extra': {**extra, 'error': str(e)}},
                    exc_info=True
                )
            raise
    return wrapper


def log_database_operation(operation, entity_type):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            extra = {
                'db_operation': operation,
                'entity_type': entity_type,
            }
            logger.debug(f"数据库操作开始: {operation} {entity_type}", extra={'extra': extra})
            
            try:
                result = func(*args, **kwargs)
                logger.debug(f"数据库操作成功: {operation} {entity_type}", extra={'extra': extra})
                return result
            except Exception as e:
                logger.error(
                    f"数据库操作失败: {operation} {entity_type}",
                    extra={'extra': {**extra, 'error': str(e)}},
                    exc_info=True
                )
                raise
        return wrapper
    return decorator


def log_transaction(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        transaction_id = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
        extra = {'transaction_id': transaction_id}
        
        logger.info(f"事务开始: {transaction_id}", extra={'extra': extra})
        
        try:
            result = func(*args, **kwargs)
            logger.info(f"事务提交成功: {transaction_id}", extra={'extra': extra})
            return result
        except Exception as e:
            logger.error(
                f"事务回滚: {transaction_id}",
                extra={'extra': {**extra, 'error': str(e)}},
                exc_info=True
            )
            raise
    return wrapper


def log_payment(payment_type, amount):
    extra = {
        'payment_type': payment_type,
        'amount': amount,
    }
    logger.info(f"支付操作: {payment_type}, 金额: {amount}", extra={'extra': extra})


def log_authentication(action, user_id=None, success=True):
    extra = {
        'action': action,
        'user_id': user_id,
        'success': success,
    }
    
    if success:
        logger.info(f"认证成功: {action}, 用户: {user_id}", extra={'extra': extra})
    else:
        logger.warning(f"认证失败: {action}, 用户: {user_id}", extra={'extra': extra})


def log_matching(match_type, count, params=None):
    extra = {
        'match_type': match_type,
        'result_count': count,
        'params': params,
    }
    logger.info(f"智能匹配完成: {match_type}, 结果数: {count}", extra={'extra': extra})
