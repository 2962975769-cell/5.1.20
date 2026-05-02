from neo4j import GraphDatabase, Session, Transaction
from flask import current_app, g
from contextlib import contextmanager
from utils.errors import DatabaseException, ErrorCode
from utils.logger import logger, log_transaction, log_database_operation


def get_db():
    if 'db_driver' not in g:
        try:
            g.db_driver = GraphDatabase.driver(
                current_app.config['NEO4J_URI'],
                auth=(
                    current_app.config['NEO4J_USER'],
                    current_app.config['NEO4J_PASSWORD']
                )
            )
            logger.info("Neo4j 数据库连接成功")
        except Exception as e:
            logger.error(f"Neo4j 数据库连接失败: {str(e)}", exc_info=True)
            raise DatabaseException(
                error_code=ErrorCode.DATABASE_CONNECTION_ERROR,
                message="数据库连接失败",
                original_exception=e
            )
    return g.db_driver


def close_db(e=None):
    driver = g.pop('db_driver', None)
    if driver is not None:
        driver.close()
        logger.info("Neo4j 数据库连接已关闭")


def init_app(app):
    app.teardown_appcontext(close_db)


@contextmanager
def get_session():
    driver = get_db()
    session = None
    try:
        session = driver.session()
        yield session
    except Exception as e:
        logger.error(f"数据库会话错误: {str(e)}", exc_info=True)
        raise DatabaseException(
            error_code=ErrorCode.DATABASE_QUERY_ERROR,
            message="数据库操作失败",
            original_exception=e
        )
    finally:
        if session is not None:
            session.close()


@contextmanager
def transaction():
    driver = get_db()
    session = None
    tx = None
    
    try:
        session = driver.session()
        tx = session.begin_transaction()
        logger.debug("数据库事务开始")
        yield tx
        tx.commit()
        logger.debug("数据库事务提交成功")
    except Exception as e:
        if tx is not None:
            try:
                tx.rollback()
                logger.warning("数据库事务已回滚")
            except Exception as rollback_error:
                logger.error(f"事务回滚失败: {str(rollback_error)}", exc_info=True)
        
        logger.error(f"数据库事务执行失败: {str(e)}", exc_info=True)
        raise DatabaseException(
            error_code=ErrorCode.DATABASE_TRANSACTION_ERROR,
            message="数据库事务执行失败",
            details={'error': str(e)},
            original_exception=e
        )
    finally:
        if session is not None:
            session.close()


def run_query(query, parameters=None, session=None):
    @log_database_operation(operation='query', entity_type='generic')
    def _execute():
        params = parameters or {}
        
        if session is not None:
            result = session.run(query, params)
            return [record.data() for record in result]
        else:
            with get_session() as sess:
                result = sess.run(query, params)
                return [record.data() for record in result]
    
    return _execute()


def run_query_single(query, parameters=None, session=None):
    @log_database_operation(operation='query_single', entity_type='generic')
    def _execute():
        params = parameters or {}
        
        if session is not None:
            result = session.run(query, params)
            record = result.single()
            return record.data() if record else None
        else:
            with get_session() as sess:
                result = sess.run(query, params)
                record = result.single()
                return record.data() if record else None
    
    return _execute()


def execute_transaction(operations):
    @log_transaction
    def _execute():
        with transaction() as tx:
            results = []
            for op in operations:
                query = op.get('query')
                params = op.get('parameters', {})
                result = tx.run(query, params)
                
                if op.get('return_single', False):
                    record = result.single()
                    results.append(record.data() if record else None)
                elif op.get('return_all', True):
                    results.append([record.data() for record in result])
                else:
                    results.append(None)
            
            return results
    
    return _execute()


def create_node(label, properties, session=None):
    @log_database_operation(operation='create', entity_type=label)
    def _execute():
        keys = properties.keys()
        set_clause = ', '.join([f'n.{k} = ${k}' for k in keys])
        
        query = f"""
        CREATE (n:{label} {{ {', '.join([f'{k}: ${k}' for k in keys])} }})
        RETURN n
        """
        
        result = run_query_single(query, properties, session=session)
        return result['n'] if result else None
    
    return _execute()


def update_node(label, node_id, properties, session=None):
    @log_database_operation(operation='update', entity_type=label)
    def _execute():
        keys = properties.keys()
        if not keys:
            return None
        
        set_clause = ', '.join([f'n.{k} = ${k}' for k in keys])
        params = {'id': node_id, **properties}
        
        query = f"""
        MATCH (n:{label} {{id: $id}})
        SET {set_clause}
        RETURN n
        """
        
        result = run_query_single(query, params, session=session)
        return result['n'] if result else None
    
    return _execute()


def get_node_by_id(label, node_id, session=None):
    query = f"""
    MATCH (n:{label} {{id: $id}})
    RETURN n
    """
    result = run_query_single(query, {'id': node_id}, session=session)
    return result['n'] if result else None


def get_node_by_property(label, property_name, property_value, session=None):
    query = f"""
    MATCH (n:{label} {{{property_name}: $value}})
    RETURN n
    """
    result = run_query_single(query, {'value': property_value}, session=session)
    return result['n'] if result else None


def delete_node(label, node_id, session=None):
    @log_database_operation(operation='delete', entity_type=label)
    def _execute():
        query = f"""
        MATCH (n:{label} {{id: $id}})
        DETACH DELETE n
        RETURN COUNT(n) as deleted
        """
        result = run_query_single(query, {'id': node_id}, session=session)
        return result.get('deleted', 0) > 0 if result else False
    
    return _execute()


def check_exists(label, property_name, property_value, session=None):
    query = f"""
    MATCH (n:{label} {{{property_name}: $value}})
    RETURN COUNT(n) > 0 as exists
    """
    result = run_query_single(query, {'value': property_value}, session=session)
    return result.get('exists', False) if result else False


def count_nodes(label, session=None):
    query = f"""
    MATCH (n:{label})
    RETURN COUNT(n) as count
    """
    result = run_query_single(query, session=session)
    return result.get('count', 0) if result else 0
