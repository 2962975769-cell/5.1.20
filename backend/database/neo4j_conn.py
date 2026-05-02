from neo4j import GraphDatabase
from flask import current_app, g

def get_db():
    if 'db' not in g:
        g.db = GraphDatabase.driver(
            current_app.config['NEO4J_URI'],
            auth=(
                current_app.config['NEO4J_USER'],
                current_app.config['NEO4J_PASSWORD']
            )
        )
    return g.db

def close_db(e=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()

def init_app(app):
    app.teardown_appcontext(close_db)

def run_query(query, parameters=None):
    with get_db().session() as session:
        result = session.run(query, parameters or {})
        return [record.data() for record in result]

def run_query_single(query, parameters=None):
    with get_db().session() as session:
        result = session.run(query, parameters or {})
        record = result.single()
        return record.data() if record else None
