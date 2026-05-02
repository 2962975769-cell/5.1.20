import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { skillsAPI, matchingAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SkillCard from '../../components/common/SkillCard';
import { FaStar, FaMapMarkerAlt, FaTag, FaArrowLeft, FaBook, FaUsers, FaSearch } from 'react-icons/fa';
import { toast } from 'react-toastify';

function SkillDetail() {
  const { skillId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [skill, setSkill] = useState(null);
  const [providers, setProviders] = useState([]);
  const [relatedSkills, setRelatedSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [matchRadius, setMatchRadius] = useState(50);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await skillsAPI.getSkill(skillId);
        setSkill(response.data.skill);
        setProviders(response.data.providers || []);
        
        const skillsResponse = await skillsAPI.getSkills({
          category: response.data.skill?.category,
        });
        setRelatedSkills(
          skillsResponse.data.skills?.filter(s => s.id !== skillId).slice(0, 3) || []
        );
      } catch (error) {
        console.error('Failed to fetch skill details:', error);
        toast.error('获取技能详情失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [skillId]);

  const handleFindProviders = async () => {
    if (!isAuthenticated) {
      toast.info('请先登录以使用智能匹配功能');
      navigate('/login');
      return;
    }

    try {
      const response = await matchingAPI.matchProviders({
        skill_id: skillId,
        radius_km: matchRadius,
      });
      setProviders(response.data.providers || []);
      toast.success(`找到 ${response.data.total_matches} 个匹配的提供者`);
    } catch (error) {
      console.error('Failed to match providers:', error);
      toast.error('匹配失败');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (!skill) {
    return (
      <div className="page-container text-center py-16">
        <h2 className="text-2xl font-bold text-secondary-900 mb-4">技能不存在</h2>
        <button onClick={() => navigate('/skills')} className="btn-primary">
          返回技能列表
        </button>
      </div>
    );
  }

  return (
    <div className="page-container">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 mb-6"
      >
        <FaArrowLeft />
        <span>返回</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-8">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h1 className="text-3xl font-bold text-secondary-900 mb-2">{skill.name}</h1>
                <span className="badge badge-info">{skill.category}</span>
              </div>
            </div>

            <p className="text-secondary-600 text-lg mb-6">{skill.description}</p>

            {skill.tags && skill.tags.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-secondary-900 mb-3 flex items-center gap-2">
                  <FaTag />
                  <span>标签</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  {skill.tags.map((tag, index) => (
                    <span key={index} className="badge badge-success">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="card p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-secondary-900 flex items-center gap-2">
                <FaUsers />
                <span>技能提供者 ({providers.length})</span>
              </h2>
              
              <div className="flex items-center gap-3">
                <select
                  value={matchRadius}
                  onChange={(e) => setMatchRadius(Number(e.target.value))}
                  className="input-field text-sm"
                >
                  <option value={10}>10 公里内</option>
                  <option value={20}>20 公里内</option>
                  <option value={50}>50 公里内</option>
                  <option value={100}>100 公里内</option>
                </select>
                <button onClick={handleFindProviders} className="btn-primary text-sm">
                  智能匹配
                </button>
              </div>
            </div>

            {providers.length > 0 ? (
              <div className="space-y-4">
                {providers.map((provider, index) => (
                  <div key={index} className="border border-secondary-200 rounded-lg p-6 hover:border-primary-300 transition-colors">
                    <SkillCard 
                      skill={skill} 
                      provider={provider.user || provider}
                      distance={provider.distance_km}
                      matchScore={provider.match_scores}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FaSearch className="text-4xl text-secondary-300 mx-auto mb-4" />
                <p className="text-secondary-600 mb-4">
                  暂无技能提供者，点击"智能匹配"查找附近的提供者
                </p>
                <button onClick={handleFindProviders} className="btn-primary">
                  开始匹配
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">快速操作</h3>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/requests/create')}
                className="btn-primary w-full"
              >
                发布需求
              </button>
              {isAuthenticated && (
                <button
                  onClick={() => navigate('/my-skills')}
                  className="btn-outline w-full"
                >
                  添加我的技能
                </button>
              )}
            </div>
          </div>

          {relatedSkills.length > 0 && (
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <FaBook />
                <span>相关技能</span>
              </h3>
              <div className="space-y-3">
                {relatedSkills.map((relatedSkill) => (
                  <button
                    key={relatedSkill.id}
                    onClick={() => navigate(`/skills/${relatedSkill.id}`)}
                    className="w-full text-left p-3 rounded-lg hover:bg-secondary-50 transition-colors"
                  >
                    <div className="font-medium text-secondary-900">{relatedSkill.name}</div>
                    <div className="text-sm text-secondary-500">{relatedSkill.category}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SkillDetail;
