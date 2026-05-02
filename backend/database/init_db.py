from neo4j import GraphDatabase
import os
from dotenv import load_dotenv

load_dotenv()

NEO4J_URI = os.getenv('NEO4J_URI', 'bolt://localhost:7687')
NEO4J_USER = os.getenv('NEO4J_USER', 'neo4j')
NEO4J_PASSWORD = os.getenv('NEO4J_PASSWORD', 'password')

def init_database():
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    
    with driver.session() as session:
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (u:User) REQUIRE u.email IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (u:User) REQUIRE u.username IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (s:Skill) REQUIRE s.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (s:Skill) REQUIRE s.name IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (r:SkillRequest) REQUIRE r.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (b:Booking) REQUIRE b.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (rv:Review) REQUIRE rv.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (t:CreditTransaction) REQUIRE t.id IS UNIQUE
        """)
        
        session.run("""
        CREATE CONSTRAINT IF NOT EXISTS FOR (n:Notification) REQUIRE n.id IS UNIQUE
        """)
        
        initial_skills = [
            {'name': '数学家教', 'category': '教育', 'description': '数学辅导和作业帮助', 'tags': ['math', 'tutoring', '教育']},
            {'name': '英语家教', 'category': '教育', 'description': '英语口语和语法辅导', 'tags': ['english', 'language', '教育']},
            {'name': '物理家教', 'category': '教育', 'description': '物理概念和问题解决', 'tags': ['physics', 'science', '教育']},
            {'name': '化学家教', 'category': '教育', 'description': '化学原理和实验室技术', 'tags': ['chemistry', 'science', '教育']},
            {'name': '编程教学', 'category': '教育', 'description': '编程和软件开发教学', 'tags': ['programming', 'coding', '教育']},
            {'name': '电器维修', 'category': '维修', 'description': '家用电器维修和服务', 'tags': ['appliance', 'repair', '维修']},
            {'name': '管道维修', 'category': '维修', 'description': '管道装置和维修', 'tags': ['plumbing', 'pipes', '维修']},
            {'name': '电气维修', 'category': '维修', 'description': '电气布线和维修', 'tags': ['electrical', 'wiring', '维修']},
            {'name': '汽车维修', 'category': '维修', 'description': '汽车机械和维修', 'tags': ['auto', 'car', 'mechanic', '维修']},
            {'name': '家具组装', 'category': '维修', 'description': '家具组装和安装', 'tags': ['furniture', 'assembly', '维修']},
            {'name': '网页开发', 'category': '技术', 'description': '网站设计和开发', 'tags': ['web', 'development', 'design', '技术']},
            {'name': '移动开发', 'category': '技术', 'description': '移动应用开发', 'tags': ['mobile', 'app', 'development', '技术']},
            {'name': '图形设计', 'category': '技术', 'description': 'UI/UX和图形设计', 'tags': ['design', 'graphics', 'ui', 'ux', '技术']},
            {'name': '数据科学', 'category': '技术', 'description': '数据分析和机器学习', 'tags': ['data', 'analytics', 'machine learning', '技术']},
            {'name': 'IT支持', 'category': '技术', 'description': '技术支持和故障排除', 'tags': ['it', 'support', 'tech', '技术']},
            {'name': '家居清洁', 'category': '家务', 'description': '专业清洁服务', 'tags': ['cleaning', 'housekeeping', '家务']},
            {'name': '园艺', 'category': '家务', 'description': '花园维护和景观设计', 'tags': ['gardening', 'landscaping', 'plants', '家务']},
            {'name': '搬家服务', 'category': '家务', 'description': '搬家帮助和运输', 'tags': ['moving', 'transport', 'delivery', '家务']},
            {'name': '宠物看护', 'category': '护理', 'description': '宠物护理和遛狗', 'tags': ['pets', 'dogs', 'cats', '护理']},
            {'name': '老年人护理', 'category': '护理', 'description': '老年人陪伴和护理', 'tags': ['elderly', 'care', 'companionship', '护理']},
            {'name': '健身训练', 'category': '健康', 'description': '私人健身训练和运动指导', 'tags': ['fitness', 'training', 'exercise', '健康']},
            {'name': '瑜伽教学', 'category': '健康', 'description': '瑜伽课和冥想', 'tags': ['yoga', 'meditation', 'flexibility', '健康']},
            {'name': '营养咨询', 'category': '健康', 'description': '饮食规划和营养建议', 'tags': ['nutrition', 'diet', 'health', '健康']},
            {'name': '烹饪课程', 'category': '创意', 'description': '烹饪课和食谱', 'tags': ['cooking', 'recipes', 'food', '创意']},
            {'name': '摄影服务', 'category': '创意', 'description': '专业摄影服务', 'tags': ['photography', 'photos', 'creative', '创意']},
        ]
        
        for skill in initial_skills:
            session.run("""
            MERGE (s:Skill {name: $name})
            ON CREATE SET 
                s.id = randomUUID(),
                s.category = $category,
                s.description = $description,
                s.tags = $tags,
                s.created_at = timestamp()
            ON MATCH SET
                s.category = $category,
                s.description = $description,
                s.tags = $tags
            """, skill)
        
        print("数据库初始化成功！")
        print("创建了约束和初始技能。")
    
    driver.close()

if __name__ == "__main__":
    init_database()
