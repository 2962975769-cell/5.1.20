import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { skillsAPI, usersAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaArrowLeft, FaUser, FaMapMarkerAlt, FaDollarSign, FaClock, FaUsers, FaTag, FaPlus, FaCheck, FaTimes, FaStar } from 'react-icons/fa';
import { toast } from 'react-toastify';

function RequestDetail() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user: currentUser } = useAuthStore();
  const [request, setRequest] = useState(null);
  const [requester, setRequester] = useState(null);
  const [collaborators, setCollaborators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinMessage, setJoinMessage] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await skillsAPI.getRequest(requestId);
        setRequest(response.data.request);
        setRequester(response.data.requester);
        setCollaborators(response.data.collaborators || []);
      } catch (error) {
        console.error('Failed to fetch request details:', error);
        toast.error('获取需求详情失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [requestId]);

  const handleJoinRequest = async () => {
    if (!isAuthenticated) {
      toast.info('请先登录');
      navigate('/login');
      return;
    }

    try {
      await skillsAPI.joinRequest(requestId, { message: joinMessage });
      toast.success('申请已提交，请等待需求发布者审核');
      setShowJoinModal(false);
      setJoinMessage('');
      
      const response = await skillsAPI.getRequest(requestId);
      setCollaborators(response.data.collaborators || []);
    } catch (error) {
      console.error('Failed to join request:', error);
      toast.error('申请失败');
    }
  };

  const handleUpdateCollaboratorStatus = async (collaboratorId, status) => {
    try {
      await skillsAPI.updateCollaboratorStatus(requestId, collaboratorId, { status });
      toast.success(status === 'accepted' ? '已接受合作者' : '已拒绝合作者');
      
      const response = await skillsAPI.getRequest(requestId);
      setCollaborators(response.data.collaborators || []);
    } catch (error) {
      console.error('Failed to update collaborator status:', error);
      toast.error('操作失败');
    }
  };

  const isOwner = currentUser?.id === requester?.id;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="page-container text-center py-16">
        <h2 className="text-2xl font-bold text-secondary-900 mb-4">需求不存在</h2>
        <button onClick={() => navigate('/requests')} className="btn-primary">
          返回需求列表
        </button>
      </div>
    );
  }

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
            <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-6 gap-4">
              <div>
                <h1 className="text-3xl font-bold text-secondary-900 mb-3">{request.title}</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`badge ${statusColors[request.status]}`}>
                    {statusText[request.status] || '未知'}
                  </span>
                  <span className="badge badge-info">{request.category}</span>
                  {request.is_crowdsourced && (
                    <span className="badge badge-success flex items-center gap-1">
                      <FaUsers className="text-xs" />
                      众包需求
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="prose max-w-none">
              <p className="text-secondary-700 text-lg whitespace-pre-wrap">{request.description}</p>
            </div>

            {request.tags && request.tags.length > 0 && (
              <div className="mt-6 pt-6 border-t border-secondary-200">
                <h3 className="text-lg font-semibold text-secondary-900 mb-3 flex items-center gap-2">
                  <FaTag />
                  <span>标签</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  {request.tags.map((tag, index) => (
                    <span key={index} className="badge badge-success">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {request.is_crowdsourced && (
            <div className="card p-8">
              <h2 className="text-2xl font-bold text-secondary-900 mb-6 flex items-center gap-2">
                <FaUsers />
                <span>合作者 ({collaborators.length})</span>
              </h2>

              {collaborators.length > 0 ? (
                <div className="space-y-4">
                  {collaborators.map((collab, index) => (
                    <div 
                      key={index} 
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-secondary-200 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <Link to={`/users/${collab.user?.id}`} className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                            <FaUser className="text-primary-500 text-xl" />
                          </div>
                          <div>
                            <div className="font-medium text-secondary-900">
                              {collab.user?.first_name || collab.user?.username}
                            </div>
                            <div className="flex items-center gap-1 text-sm text-secondary-500">
                              <FaStar className="text-yellow-400 text-xs" />
                              <span>{collab.user?.rating?.toFixed(1) || '0.0'}</span>
                            </div>
                          </div>
                        </Link>
                        
                        <span className={`badge ${
                          collab.relation?.status === 'accepted' ? 'badge-success' :
                          collab.relation?.status === 'rejected' ? 'badge-danger' :
                          'badge-warning'
                        }`}>
                          {collab.relation?.status === 'accepted' ? '已接受' :
                           collab.relation?.status === 'rejected' ? '已拒绝' :
                           '待审核'}
                        </span>
                      </div>

                      {isOwner && collab.relation?.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleUpdateCollaboratorStatus(collab.user?.id, 'accepted')}
                            className="btn-primary text-sm py-1.5 px-4 flex items-center gap-1"
                          >
                            <FaCheck />
                            接受
                          </button>
                          <button
                            onClick={() => handleUpdateCollaboratorStatus(collab.user?.id, 'rejected')}
                            className="btn-danger text-sm py-1.5 px-4 flex items-center gap-1"
                          >
                            <FaTimes />
                            拒绝
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FaUsers className="text-4xl text-secondary-300 mx-auto mb-4" />
                  <p className="text-secondary-600">暂无合作者申请</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">需求信息</h3>
            <div className="space-y-4">
              {(request.budget_min !== undefined || request.budget_max !== undefined) && (
                <div className="flex items-center gap-3">
                  <FaDollarSign className="text-primary-500" />
                  <div>
                    <div className="text-sm text-secondary-500">预算</div>
                    <div className="font-semibold text-secondary-900">
                      ¥{request.budget_min || '0'} - ¥{request.budget_max || '协商'}
                    </div>
                  </div>
                </div>
              )}

              {request.urgency && (
                <div className="flex items-center gap-3">
                  <FaClock className={request.urgency === 'urgent' ? 'text-red-500' : 'text-secondary-400'} />
                  <div>
                    <div className="text-sm text-secondary-500">紧急程度</div>
                    <div className="font-semibold text-secondary-900">
                      {request.urgency === 'urgent' ? '紧急' : 
                       request.urgency === 'high' ? '高' : '普通'}
                    </div>
                  </div>
                </div>
              )}

              {request.is_crowdsourced && request.max_collaborators && (
                <div className="flex items-center gap-3">
                  <FaUsers className="text-primary-500" />
                  <div>
                    <div className="text-sm text-secondary-500">最多合作者</div>
                    <div className="font-semibold text-secondary-900">
                      {request.max_collaborators} 人
                    </div>
                  </div>
                </div>
              )}

              {request.location_name && (
                <div className="flex items-center gap-3">
                  <FaMapMarkerAlt className="text-primary-500" />
                  <div>
                    <div className="text-sm text-secondary-500">位置</div>
                    <div className="font-semibold text-secondary-900">
                      {request.location_name}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {requester && (
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">发布者</h3>
              <Link to={`/users/${requester.id}`} className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center">
                  {requester.avatar_url ? (
                    <img 
                      src={requester.avatar_url} 
                      alt={requester.username}
                      className="w-16 h-16 rounded-full object-cover"
                    />
                  ) : (
                    <FaUser className="text-primary-500 text-2xl" />
                  )}
                </div>
                <div>
                  <div className="font-semibold text-secondary-900">
                    {requester.first_name || requester.username}
                  </div>
                  <div className="flex items-center gap-1 text-sm text-secondary-500">
                    <FaStar className="text-yellow-400 text-xs" />
                    <span>{requester.rating?.toFixed(1) || '0.0'}</span>
                    <span className="text-secondary-400">({requester.review_count || 0} 评价)</span>
                  </div>
                  {requester.verified && (
                    <span className="badge badge-success text-xs mt-1">已认证</span>
                  )}
                </div>
              </Link>
            </div>
          )}

          {request.status === 'open' && !isOwner && (
            <div className="card p-6">
              {isAuthenticated ? (
                <button
                  onClick={() => setShowJoinModal(true)}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  <FaPlus />
                  <span>申请参与</span>
                </button>
              ) : (
                <Link to="/login" className="btn-primary w-full flex items-center justify-center gap-2">
                  <FaUser />
                  <span>登录后申请</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {showJoinModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-secondary-900 mb-4">申请参与</h3>
            <p className="text-secondary-600 mb-4">
              请向需求发布者介绍一下您的相关技能或经验：
            </p>
            <textarea
              value={joinMessage}
              onChange={(e) => setJoinMessage(e.target.value)}
              rows={4}
              className="input-field resize-none"
              placeholder="例如：我有5年数学家教经验，擅长初高中数学辅导..."
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowJoinModal(false)}
                className="btn-secondary flex-1"
              >
                取消
              </button>
              <button
                onClick={handleJoinRequest}
                className="btn-primary flex-1"
              >
                提交申请
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RequestDetail;
