import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { matchingAPI, skillsAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SkillCard from '../../components/common/SkillCard';
import RequestCard from '../../components/common/RequestCard';
import { FaSearch, FaMapMarkerAlt, FaUsers, FaExchangeAlt, FaStar } from 'react-icons/fa';
import { toast } from 'react-toastify';

function Matching() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [matchType, setMatchType] = useState('providers');
  const [skills, setSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  
  const [searchParams, setSearchParams] = useState({
    skill_id: '',
    category: '',
    radius_km: 50,
    min_rating: 0.0,
    available: true,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [skillsResponse, categoriesResponse] = await Promise.all([
          skillsAPI.getSkills(),
          skillsAPI.getCategories(),
        ]);
        
        setSkills(skillsResponse.data.skills || []);
        setCategories(categoriesResponse.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      }
    };

    fetchData();
  }, []);

  const handleMatchProviders = async () => {
    if (!searchParams.skill_id && !searchParams.category) {
      toast.warning('请至少选择一个技能或分类');
      return;
    }

    setLoading(true);
    setHasSearched(true);

    try {
      const response = await matchingAPI.matchProviders({
        skill_id: searchParams.skill_id || undefined,
        category: searchParams.category || undefined,
        radius_km: searchParams.radius_km,
        min_rating: searchParams.min_rating,
        available: searchParams.available,
      });

      setResults(response.data.providers || []);
      toast.success(`找到 ${response.data.total_matches} 个匹配的技能提供者`);
    } catch (error) {
      console.error('Failed to match providers:', error);
      toast.error('匹配失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleMatchRequests = async () => {
    setLoading(true);
    setHasSearched(true);

    try {
      const response = await matchingAPI.matchRequests({
        radius_km: searchParams.radius_km,
      });

      setResults(response.data.requests || []);
      toast.success(`找到 ${response.data.total_matches} 个匹配的需求`);
    } catch (error) {
      console.error('Failed to match requests:', error);
      toast.error('匹配失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (matchType === 'providers') {
      handleMatchProviders();
    } else {
      handleMatchRequests();
    }
  };

  return (
    <div className="page-container">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">智能匹配</h1>
        <p className="text-secondary-600">
          基于地理位置和技能标签的智能推荐系统
        </p>
      </div>

      <div className="card p-6 mb-8">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <button
            onClick={() => {
              setMatchType('providers');
              setHasSearched(false);
              setResults([]);
            }}
            className={`flex-1 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
              matchType === 'providers'
                ? 'bg-primary-500 text-white'
                : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
            }`}
          >
            <FaUsers />
            <span>查找技能提供者</span>
          </button>
          
          <button
            onClick={() => {
              setMatchType('requests');
              setHasSearched(false);
              setResults([]);
            }}
            className={`flex-1 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
              matchType === 'requests'
                ? 'bg-primary-500 text-white'
                : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
            }`}
          >
            <FaSearch />
            <span>查找需求</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {matchType === 'providers' && (
            <>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  技能
                </label>
                <select
                  value={searchParams.skill_id}
                  onChange={(e) => setSearchParams(prev => ({ ...prev, skill_id: e.target.value }))}
                  className="input-field"
                >
                  <option value="">全部技能</option>
                  {skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  分类
                </label>
                <select
                  value={searchParams.category}
                  onChange={(e) => setSearchParams(prev => ({ ...prev, category: e.target.value }))}
                  className="input-field"
                >
                  <option value="">全部分类</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              <FaMapMarkerAlt className="inline mr-1" />
              搜索范围
            </label>
            <select
              value={searchParams.radius_km}
              onChange={(e) => setSearchParams(prev => ({ ...prev, radius_km: Number(e.target.value) }))}
              className="input-field"
            >
              <option value={10}>10 公里内</option>
              <option value={20}>20 公里内</option>
              <option value={50}>50 公里内</option>
              <option value={100}>100 公里内</option>
              <option value={500}>500 公里内</option>
            </select>
          </div>

          {matchType === 'providers' && (
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                <FaStar className="inline mr-1" />
                最低评分
              </label>
              <select
                value={searchParams.min_rating}
                onChange={(e) => setSearchParams(prev => ({ ...prev, min_rating: Number(e.target.value) }))}
                className="input-field"
              >
                <option value={0}>全部</option>
                <option value={3}>3.0 分以上</option>
                <option value={4}>4.0 分以上</option>
                <option value={4.5}>4.5 分以上</option>
              </select>
            </div>
          )}
        </div>

        <button
          onClick={handleSearch}
          disabled={loading}
          className="btn-primary w-full flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <LoadingSpinner size="sm" />
              <span>匹配中...</span>
            </>
          ) : (
            <>
              <FaSearch />
              <span>开始匹配</span>
            </>
          )}
        </button>
      </div>

      {hasSearched && (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-secondary-900">
              匹配结果 ({results.length})
            </h2>
          </div>

          {results.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {matchType === 'providers' ? (
                results.map((result, index) => (
                  <div key={index} className="relative">
                    {result.match_scores && (
                      <div className="absolute -top-3 -right-3 z-10">
                        <div className="bg-primary-500 text-white px-3 py-1 rounded-full text-sm font-bold shadow-lg">
                          匹配度: {result.match_scores.total_score}
                        </div>
                      </div>
                    )}
                    <SkillCard
                      skill={result.skill_details?.skill || result.user}
                      provider={result.user}
                      distance={result.distance_km}
                      matchScore={result.match_scores}
                    />
                  </div>
                ))
              ) : (
                results.map((result, index) => (
                  <div key={index} className="relative">
                    {result.match_scores && (
                      <div className="absolute -top-3 -right-3 z-10">
                        <div className="bg-primary-500 text-white px-3 py-1 rounded-full text-sm font-bold shadow-lg">
                          匹配度: {result.match_scores.total_score}
                        </div>
                      </div>
                    )}
                    <RequestCard
                      request={result.request}
                      requester={result.requester}
                    />
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="text-center py-16">
              <div className="w-24 h-24 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <FaSearch className="text-4xl text-secondary-400" />
              </div>
              <h3 className="text-xl font-semibold text-secondary-900 mb-2">
                未找到匹配结果
              </h3>
              <p className="text-secondary-600 mb-6">
                尝试调整搜索条件或扩大搜索范围
              </p>
            </div>
          )}
        </div>
      )}

      {!hasSearched && (
        <div className="text-center py-16">
          <div className="w-24 h-24 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaExchangeAlt className="text-4xl text-primary-500" />
          </div>
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">
            准备好开始匹配了吗？
          </h3>
          <p className="text-secondary-600 mb-6 max-w-md mx-auto">
            我们的智能匹配系统会根据您的位置和技能偏好，为您推荐最合适的技能提供者或需求
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="card p-4">
              <div className="text-2xl font-bold text-primary-500 mb-1">1</div>
              <div className="font-medium text-secondary-900">选择类型</div>
              <div className="text-sm text-secondary-500">找提供者或需求</div>
            </div>
            <div className="card p-4">
              <div className="text-2xl font-bold text-primary-500 mb-1">2</div>
              <div className="font-medium text-secondary-900">设置条件</div>
              <div className="text-sm text-secondary-500">技能、距离、评分</div>
            </div>
            <div className="card p-4">
              <div className="text-2xl font-bold text-primary-500 mb-1">3</div>
              <div className="font-medium text-secondary-900">获取匹配</div>
              <div className="text-sm text-secondary-500">智能推荐结果</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Matching;
