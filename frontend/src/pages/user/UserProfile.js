import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { usersAPI, matchingAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SkillCard from '../../components/common/SkillCard';
import { FaArrowLeft, FaStar, FaUser, FaMapMarkerAlt, FaCheck, FaCalendar, FaTags, FaSearch } from 'react-icons/fa';
import { toast } from 'react-toastify';

function UserProfile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const [user, setUser] = useState(null);
  const [skills, setSkills] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('skills');

  const isOwnProfile = currentUser?.id === userId;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileResponse, skillsResponse, reviewsResponse] = await Promise.all([
          usersAPI.getUserProfile(userId),
          usersAPI.getUserSkills(userId),
          usersAPI.getUserReviews(userId),
        ]);
        
        setUser(profileResponse.data.user);
        setSkills(skillsResponse.data.skills || []);
        setReviews(reviewsResponse.data.reviews || []);
      } catch (error) {
        console.error('Failed to fetch user profile:', error);
        toast.error('获取用户资料失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId]);

  const handleFindMatchingRequests = async () => {
    if (!isAuthenticated) {
      toast.info('请先登录');
      navigate('/login');
      return;
    }
    
    try {
      const response = await matchingAPI.matchRequests({
        user_id: userId,
        radius_km: 50,
      });
      
      toast.success(`找到 ${response.data.total_matches} 个匹配的需求`);
      navigate('/matching');
    } catch (error) {
      console.error('Failed to match requests:', error);
      toast.error('匹配失败');
    }
  };

  const proficiencyText = {
    beginner: '入门',
    intermediate: '中级',
    advanced: '高级',
    expert: '专家',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-container text-center py-16">
        <h2 className="text-2xl font-bold text-secondary-900 mb-4">用户不存在</h2>
        <button onClick={() => navigate('/skills')} className="btn-primary">
          浏览技能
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
        <div className="space-y-6">
          <div className="card p-6">
            <div className="text-center mb-6">
              <div className="w-28 h-28 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-4">
                {user.avatar_url ? (
                  <img 
                    src={user.avatar_url} 
                    alt={user.username}
                    className="w-28 h-28 rounded-full object-cover"
                  />
                ) : (
                  <FaUser className="text-primary-500 text-4xl" />
                )}
              </div>
              <h2 className="text-2xl font-bold text-secondary-900">
                {user.first_name || user.username}
              </h2>
              <p className="text-secondary-500">@{user.username}</p>
              
              {user.verified && (
                <span className="badge badge-success mt-2 inline-flex items-center gap-1">
                  <FaCheck className="text-xs" />
                  已认证
                </span>
              )}
            </div>

            <div className="space-y-4">
              {user.rating !== undefined && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <FaStar className="text-yellow-400" />
                    <span className="text-lg font-bold text-secondary-900">
                      {user.rating?.toFixed(1) || '0.0'}
                    </span>
                  </div>
                  <span className="text-secondary-500">
                    ({user.review_count || 0} 条评价)
                  </span>
                </div>
              )}

              {user.location_name && (
                <div className="flex items-center gap-3 text-secondary-600">
                  <FaMapMarkerAlt className="text-primary-500" />
                  <span>{user.location_name}</span>
                </div>
              )}

              {user.bio && (
                <div className="pt-3 border-t border-secondary-200">
                  <p className="text-secondary-700">{user.bio}</p>
                </div>
              )}
            </div>

            {!isOwnProfile && (
              <div className="mt-6 pt-6 border-t border-secondary-200 space-y-3">
                <button
                  onClick={handleFindMatchingRequests}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  <FaSearch />
                  <span>为 TA 推荐需求</span>
                </button>
              </div>
            )}
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">快捷操作</h3>
            <div className="space-y-2">
              <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors text-left">
                <FaCalendar className="text-primary-500" />
                <span className="text-secondary-700">查看预约</span>
              </button>
              <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors text-left">
                <FaTags className="text-primary-500" />
                <span className="text-secondary-700">浏览技能</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="card p-4 text-center">
              <FaTags className="text-blue-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">{skills.length}</div>
              <div className="text-sm text-secondary-500">技能数量</div>
            </div>
            
            <div className="card p-4 text-center">
              <FaStar className="text-yellow-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">
                {user.rating?.toFixed(1) || '0.0'}
              </div>
              <div className="text-sm text-secondary-500">平均评分</div>
            </div>
            
            <div className="card p-4 text-center">
              <FaCalendar className="text-green-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">{user.review_count || 0}</div>
              <div className="text-sm text-secondary-500">评价数量</div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex gap-4 mb-6 border-b border-secondary-200">
              <button
                onClick={() => setActiveTab('skills')}
                className={`pb-4 px-2 font-medium transition-colors border-b-2 ${
                  activeTab === 'skills'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-secondary-500 hover:text-secondary-700'
                }`}
              >
                技能 ({skills.length})
              </button>
              <button
                onClick={() => setActiveTab('reviews')}
                className={`pb-4 px-2 font-medium transition-colors border-b-2 ${
                  activeTab === 'reviews'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-secondary-500 hover:text-secondary-700'
                }`}
              >
                评价 ({reviews.length})
              </button>
            </div>

            {activeTab === 'skills' && (
              <div>
                {skills.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {skills.map((item, index) => (
                      <div key={index} className="p-4 bg-secondary-50 rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-semibold text-secondary-900">
                            {item.skill?.name}
                          </h4>
                          <span className={`badge ${
                            item.relation?.is_available ? 'badge-success' : 'badge-danger'
                          }`}>
                            {item.relation?.is_available ? '可提供' : '暂不提供'}
                          </span>
                        </div>
                        <p className="text-secondary-600 text-sm mb-2">
                          {item.skill?.category}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge badge-info">
                            {proficiencyText[item.relation?.proficiency] || item.relation?.proficiency}
                          </span>
                          {item.relation?.hourly_rate && (
                            <span className="text-primary-600 font-medium">
                              ¥{item.relation.hourly_rate}/小时
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FaTags className="text-4xl text-secondary-300 mx-auto mb-4" />
                    <p className="text-secondary-600">该用户暂未添加任何技能</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div>
                {reviews.length > 0 ? (
                  <div className="space-y-4">
                    {reviews.map((item, index) => (
                      <div key={index} className="p-4 bg-secondary-50 rounded-lg">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                              {item.reviewer?.avatar_url ? (
                                <img
                                  src={item.reviewer.avatar_url}
                                  alt={item.reviewer.username}
                                  className="w-10 h-10 rounded-full object-cover"
                                />
                              ) : (
                                <FaUser className="text-primary-500" />
                              )}
                            </div>
                            <div>
                              <div className="font-medium text-secondary-900">
                                {item.reviewer?.first_name || item.reviewer?.username}
                              </div>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <FaStar
                                    key={star}
                                    className={`text-sm ${
                                      star <= (item.review?.rating || 0)
                                        ? 'text-yellow-400'
                                        : 'text-secondary-300'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                        {item.review?.comment && (
                          <p className="text-secondary-700 ml-13">{item.review.comment}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FaStar className="text-4xl text-secondary-300 mx-auto mb-4" />
                    <p className="text-secondary-600">暂无评价</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserProfile;
