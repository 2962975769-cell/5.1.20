import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../store/useAuthStore';
import { usersAPI, skillsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaUser, FaEdit, FaStar, FaCoins, FaCalendar, FaTags, FaBook, FaCreditCard, FaVideo, FaMapMarkerAlt, FaPhone, FaEnvelope, FaClock, FaCheck } from 'react-icons/fa';
import { toast } from 'react-toastify';

function Profile() {
  const { user, updateUser, isLoading: authLoading } = useAuthStore();
  const [mySkills, setMySkills] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    bio: '',
    location_name: '',
  });

  useEffect(() => {
    if (user) {
      setEditForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
        bio: user.bio || '',
        location_name: user.location_name || '',
      });
    }
  }, [user]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [skillsResponse, requestsResponse] = await Promise.all([
          skillsAPI.getMySkills(),
          skillsAPI.getMyRequests(),
        ]);
        
        setMySkills(skillsResponse.data.skills || []);
        setMyRequests(requestsResponse.data.requests || []);
      } catch (error) {
        console.error('Failed to fetch profile data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSaveProfile = async () => {
    const result = await updateUser(editForm);
    if (result.success) {
      toast.success('个人资料已更新');
      setIsEditing(false);
    } else {
      toast.error(result.error || '更新失败');
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const statusColors = {
    open: 'badge-success',
    in_progress: 'badge-warning',
    completed: 'badge-info',
    cancelled: 'badge-danger',
  };

  const statusText = {
    open: '进行中',
    in_progress: '处理中',
    completed: '已完成',
    cancelled: '已取消',
  };

  const proficiencyText = {
    beginner: '入门',
    intermediate: '中级',
    advanced: '高级',
    expert: '专家',
  };

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-container text-center py-16">
        <h2 className="text-2xl font-bold text-secondary-900 mb-4">请先登录</h2>
        <Link to="/login" className="btn-primary">
          去登录
        </Link>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-6">
          <div className="card p-6">
            <div className="text-center mb-6">
              <div className="w-24 h-24 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-4">
                {user.avatar_url ? (
                  <img 
                    src={user.avatar_url} 
                    alt={user.username}
                    className="w-24 h-24 rounded-full object-cover"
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
              {isEditing ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm text-secondary-600 mb-1">名字</label>
                      <input
                        type="text"
                        name="first_name"
                        value={editForm.first_name}
                        onChange={handleEditChange}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-secondary-600 mb-1">姓氏</label>
                      <input
                        type="text"
                        name="last_name"
                        value={editForm.last_name}
                        onChange={handleEditChange}
                        className="input-field"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm text-secondary-600 mb-1">
                      <FaPhone className="inline mr-1" />
                      电话
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={editForm.phone}
                      onChange={handleEditChange}
                      className="input-field"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm text-secondary-600 mb-1">
                      <FaMapMarkerAlt className="inline mr-1" />
                      位置
                    </label>
                    <input
                      type="text"
                      name="location_name"
                      value={editForm.location_name}
                      onChange={handleEditChange}
                      className="input-field"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm text-secondary-600 mb-1">个人简介</label>
                    <textarea
                      name="bio"
                      value={editForm.bio}
                      onChange={handleEditChange}
                      rows={3}
                      className="input-field resize-none"
                    />
                  </div>
                  
                  <div className="flex gap-3">
                    <button
                      onClick={() => setIsEditing(false)}
                      className="btn-secondary flex-1"
                    >
                      取消
                    </button>
                    <button
                      onClick={handleSaveProfile}
                      className="btn-primary flex-1"
                    >
                      保存
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {user.email && (
                    <div className="flex items-center gap-3 text-secondary-600">
                      <FaEnvelope className="text-primary-500" />
                      <span>{user.email}</span>
                    </div>
                  )}
                  
                  {user.phone && (
                    <div className="flex items-center gap-3 text-secondary-600">
                      <FaPhone className="text-primary-500" />
                      <span>{user.phone}</span>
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
                  
                  <button
                    onClick={() => setIsEditing(true)}
                    className="btn-outline w-full flex items-center justify-center gap-2 mt-4"
                  >
                    <FaEdit />
                    <span>编辑资料</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">快捷操作</h3>
            <div className="space-y-2">
              <Link to="/my-skills" className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors">
                <FaTags className="text-primary-500" />
                <span className="text-secondary-700">我的技能</span>
              </Link>
              <Link to="/my-bookings" className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors">
                <FaCalendar className="text-primary-500" />
                <span className="text-secondary-700">我的预约</span>
              </Link>
              <Link to="/my-credits" className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors">
                <FaCoins className="text-primary-500" />
                <span className="text-secondary-700">我的积分</span>
              </Link>
              <Link to="/matching" className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors">
                <FaSearch className="text-primary-500" />
                <span className="text-secondary-700">智能匹配</span>
              </Link>
              <Link to="/requests/create" className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary-50 transition-colors">
                <FaPlus className="text-primary-500" />
                <span className="text-secondary-700">发布需求</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-4 text-center">
              <FaStar className="text-yellow-400 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">
                {user.rating?.toFixed(1) || '0.0'}
              </div>
              <div className="text-sm text-secondary-500">平均评分</div>
            </div>
            
            <div className="card p-4 text-center">
              <FaCoins className="text-yellow-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">
                {user.available_credits || 0}
              </div>
              <div className="text-sm text-secondary-500">可用积分</div>
            </div>
            
            <div className="card p-4 text-center">
              <FaBook className="text-blue-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">
                {mySkills.length}
              </div>
              <div className="text-sm text-secondary-500">技能数量</div>
            </div>
            
            <div className="card p-4 text-center">
              <FaClock className="text-green-500 text-2xl mx-auto mb-2" />
              <div className="text-2xl font-bold text-secondary-900">
                {user.review_count || 0}
              </div>
              <div className="text-sm text-secondary-500">评价数量</div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
                <FaTags />
                我的技能
              </h3>
              <Link to="/my-skills" className="text-primary-600 hover:text-primary-700 text-sm">
                管理全部 →
              </Link>
            </div>

            {mySkills.length > 0 ? (
              <div className="space-y-4">
                {mySkills.slice(0, 3).map((item, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                        <FaTags className="text-primary-500 text-xl" />
                      </div>
                      <div>
                        <div className="font-medium text-secondary-900">
                          {item.skill?.name}
                        </div>
                        <div className="text-sm text-secondary-500">
                          {proficiencyText[item.relation?.proficiency] || item.relation?.proficiency}
                          {item.relation?.hourly_rate && ` · ¥${item.relation.hourly_rate}/小时`}
                        </div>
                      </div>
                    </div>
                    <span className={`badge ${item.relation?.is_available ? 'badge-success' : 'badge-danger'}`}>
                      {item.relation?.is_available ? '可提供' : '暂不提供'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FaTags className="text-4xl text-secondary-300 mx-auto mb-4" />
                <p className="text-secondary-600 mb-4">您还没有添加任何技能</p>
                <Link to="/my-skills" className="btn-primary inline-flex items-center gap-2">
                  <FaPlus />
                  添加技能
                </Link>
              </div>
            )}
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
                <FaCalendar />
                我的需求
              </h3>
              <Link to="/requests/create" className="text-primary-600 hover:text-primary-700 text-sm">
                发布新需求 →
              </Link>
            </div>

            {myRequests.length > 0 ? (
              <div className="space-y-4">
                {myRequests.slice(0, 3).map((request) => (
                  <div key={request.id} className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-secondary-900 truncate">
                        {request.title}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-sm text-secondary-500">
                        <span>{request.category}</span>
                        {request.budget_min !== undefined && (
                          <span>¥{request.budget_min} - ¥{request.budget_max || '协商'}</span>
                        )}
                      </div>
                    </div>
                    <span className={`badge ${statusColors[request.status]}`}>
                      {statusText[request.status]}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FaCalendar className="text-4xl text-secondary-300 mx-auto mb-4" />
                <p className="text-secondary-600 mb-4">您还没有发布任何需求</p>
                <Link to="/requests/create" className="btn-primary inline-flex items-center gap-2">
                  <FaPlus />
                  发布需求
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;
