import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { bookingsAPI, webrtcAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaArrowLeft, FaUser, FaStar, FaCalendar, FaClock, FaDollarSign, FaCheck, FaTimes, FaVideo, FaComments, FaEdit } from 'react-icons/fa';
import { toast } from 'react-toastify';

function BookingDetail() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();
  const [booking, setBooking] = useState(null);
  const [client, setClient] = useState(null);
  const [provider, setProvider] = useState(null);
  const [skill, setSkill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showNegotiateModal, setShowNegotiateModal] = useState(false);
  const [negotiatePrice, setNegotiatePrice] = useState('');

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const response = await bookingsAPI.getBooking(bookingId);
        setBooking(response.data.booking);
        setClient(response.data.client);
        setProvider(response.data.provider);
        setSkill(response.data.skill);
      } catch (error) {
        console.error('Failed to fetch booking:', error);
        toast.error('获取预约详情失败');
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [bookingId]);

  const handleAccept = async () => {
    try {
      await bookingsAPI.acceptBooking(bookingId);
      toast.success('预约已确认');
      window.location.reload();
    } catch (error) {
      console.error('Failed to accept booking:', error);
      toast.error('确认失败');
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('确定要取消这个预约吗？')) {
      return;
    }
    
    try {
      await bookingsAPI.cancelBooking(bookingId);
      toast.success('预约已取消');
      window.location.reload();
    } catch (error) {
      console.error('Failed to cancel booking:', error);
      toast.error('取消失败');
    }
  };

  const handleComplete = async () => {
    try {
      await bookingsAPI.completeBooking(bookingId);
      toast.success('预约已完成');
      window.location.reload();
    } catch (error) {
      console.error('Failed to complete booking:', error);
      toast.error('完成失败');
    }
  };

  const handleNegotiate = async () => {
    if (!negotiatePrice || Number(negotiatePrice) <= 0) {
      toast.error('请输入有效的价格');
      return;
    }

    try {
      await bookingsAPI.negotiateBooking(bookingId, {
        price: Number(negotiatePrice),
      });
      toast.success('议价已发送');
      setShowNegotiateModal(false);
      setNegotiatePrice('');
    } catch (error) {
      console.error('Failed to negotiate:', error);
      toast.error('议价失败');
    }
  };

  const handleStartVideoCall = async () => {
    try {
      const targetUserId = currentUser?.id === client?.id ? provider?.id : client?.id;
      
      const response = await webrtcAPI.createRoom({
        booking_id: bookingId,
        target_user_id: targetUserId,
      });
      
      toast.success('视频通话已创建');
      navigate(`/video-call/${response.data.room_id}`);
    } catch (error) {
      console.error('Failed to create video room:', error);
      toast.error('创建视频通话失败');
    }
  };

  const statusColors = {
    pending: 'badge-warning',
    confirmed: 'badge-info',
    completed: 'badge-success',
    cancelled: 'badge-danger',
    expired: 'badge-danger',
  };

  const statusText = {
    pending: '待确认',
    confirmed: '已确认',
    completed: '已完成',
    cancelled: '已取消',
    expired: '已过期',
  };

  const formatDateTime = (timestamp) => {
    if (!timestamp) return '未知';
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isClient = currentUser?.id === client?.id;
  const isProvider = currentUser?.id === provider?.id;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="page-container text-center py-16">
        <h2 className="text-2xl font-bold text-secondary-900 mb-4">预约不存在</h2>
        <button onClick={() => navigate('/my-bookings')} className="btn-primary">
          我的预约
        </button>
      </div>
    );
  }

  return (
    <div className="page-container max-w-4xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 mb-6"
      >
        <FaArrowLeft />
        <span>返回</span>
      </button>

      <div className="card p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-secondary-900">
              预约详情
            </h1>
            <p className="text-secondary-500 mt-1">
              #{booking.id}
            </p>
          </div>
          <span className={`badge ${statusColors[booking.status]} text-lg px-4 py-2`}>
            {statusText[booking.status] || booking.status}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
              <FaCalendar className="text-primary-500" />
              预约信息
            </h3>
            
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <FaClock className="text-primary-500 mt-1" />
                <div>
                  <div className="text-sm text-secondary-500">开始时间</div>
                  <div className="font-medium text-secondary-900">
                    {formatDateTime(booking.start_time)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FaClock className="text-primary-500 mt-1" />
                <div>
                  <div className="text-sm text-secondary-500">结束时间</div>
                  <div className="font-medium text-secondary-900">
                    {formatDateTime(booking.end_time)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FaClock className="text-primary-500 mt-1" />
                <div>
                  <div className="text-sm text-secondary-500">时长</div>
                  <div className="font-medium text-secondary-900">
                    {booking.duration_minutes} 分钟
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FaDollarSign className="text-primary-500 mt-1" />
                <div>
                  <div className="text-sm text-secondary-500">每小时单价</div>
                  <div className="font-medium text-secondary-900">
                    ¥{booking.hourly_rate?.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-secondary-200">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-medium text-secondary-700">总费用</span>
                  <span className="text-2xl font-bold text-primary-600">
                    ¥{booking.total_amount?.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
              <FaUser className="text-primary-500" />
              相关方
            </h3>

            <div className="space-y-4">
              <div className="p-4 bg-secondary-50 rounded-lg">
                <div className="text-sm text-secondary-500 mb-2">
                  客户 {isClient && <span className="text-primary-600">(我)</span>}
                </div>
                <Link 
                  to={`/users/${client?.id}`}
                  className="flex items-center gap-3"
                >
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    {client?.avatar_url ? (
                      <img
                        src={client.avatar_url}
                        alt={client.username}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                    ) : (
                      <FaUser className="text-primary-500" />
                    )}
                  </div>
                  <div>
                    <div className="font-medium text-secondary-900 hover:text-primary-600">
                      {client?.first_name || client?.username}
                    </div>
                    {client?.rating !== undefined && (
                      <div className="flex items-center gap-1 text-sm text-secondary-500">
                        <FaStar className="text-yellow-400" />
                        <span>{client.rating?.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                </Link>
              </div>

              <div className="p-4 bg-secondary-50 rounded-lg">
                <div className="text-sm text-secondary-500 mb-2">
                  提供者 {isProvider && <span className="text-primary-600">(我)</span>}
                </div>
                <Link 
                  to={`/users/${provider?.id}`}
                  className="flex items-center gap-3"
                >
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    {provider?.avatar_url ? (
                      <img
                        src={provider.avatar_url}
                        alt={provider.username}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                    ) : (
                      <FaUser className="text-primary-500" />
                    )}
                  </div>
                  <div>
                    <div className="font-medium text-secondary-900 hover:text-primary-600">
                      {provider?.first_name || provider?.username}
                    </div>
                    {provider?.rating !== undefined && (
                      <div className="flex items-center gap-1 text-sm text-secondary-500">
                        <FaStar className="text-yellow-400" />
                        <span>{provider.rating?.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                </Link>
              </div>
            </div>

            {skill && (
              <div className="mt-4 p-4 bg-primary-50 rounded-lg">
                <div className="text-sm text-secondary-500 mb-2">服务</div>
                <Link to={`/skills/${skill.id}`} className="font-medium text-primary-600 hover:underline">
                  {skill.name}
                </Link>
                <span className="text-secondary-400 mx-2">·</span>
                <span className="text-secondary-600">{skill.category}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="text-lg font-semibold text-secondary-900 mb-4">操作</h3>
        
        <div className="flex flex-wrap gap-3">
          {booking.status === 'confirmed' && (
            <button
              onClick={handleStartVideoCall}
              className="btn-primary flex items-center gap-2"
            >
              <FaVideo />
              <span>视频通话</span>
            </button>
          )}

          {booking.status === 'pending' && isProvider && (
            <>
              <button
                onClick={handleAccept}
                className="btn-primary flex items-center gap-2"
              >
                <FaCheck />
                <span>接受预约</span>
              </button>
              <button
                onClick={() => setShowNegotiateModal(true)}
                className="btn-outline flex items-center gap-2"
              >
                <FaEdit />
                <span>议价</span>
              </button>
            </>
          )}

          {booking.status === 'confirmed' && isClient && (
            <button
              onClick={handleComplete}
              className="btn-primary flex items-center gap-2"
            >
              <FaCheck />
              <span>确认完成</span>
            </button>
          )}

          {['pending', 'confirmed'].includes(booking.status) && (
            <button
              onClick={handleCancel}
              className="btn-danger flex items-center gap-2"
            >
              <FaTimes />
              <span>取消预约</span>
            </button>
          )}
        </div>

        {booking.negotiation_status === 'pending_provider' && isProvider && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-yellow-800">
              客户提出议价：¥{booking.negotiation_price} / 小时
            </p>
            <div className="flex gap-3 mt-3">
              <button
                onClick={() => handleAccept()}
                className="btn-primary text-sm"
              >
                接受新价格
              </button>
              <button
                onClick={() => setShowNegotiateModal(true)}
                className="btn-secondary text-sm"
              >
                继续议价
              </button>
            </div>
          </div>
        )}

        {booking.negotiation_status === 'pending_client' && isClient && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-yellow-800">
              提供者提出议价：¥{booking.negotiation_price} / 小时
            </p>
            <div className="flex gap-3 mt-3">
              <button
                onClick={async () => {
                  await bookingsAPI.negotiateBooking(bookingId, {
                    price: booking.negotiation_price,
                  });
                  toast.success('已接受价格');
                }}
                className="btn-primary text-sm"
              >
                接受新价格
              </button>
              <button
                onClick={() => setShowNegotiateModal(true)}
                className="btn-secondary text-sm"
              >
                继续议价
              </button>
            </div>
          </div>
        )}
      </div>

      {showNegotiateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-secondary-900 mb-6">议价</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  当前价格
                </label>
                <div className="text-lg font-medium text-secondary-900">
                  ¥{booking.hourly_rate?.toFixed(2)} / 小时
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  新价格（元/小时）
                </label>
                <input
                  type="number"
                  min="0"
                  value={negotiatePrice}
                  onChange={(e) => setNegotiatePrice(e.target.value)}
                  placeholder="请输入新价格"
                  className="input-field"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowNegotiateModal(false);
                    setNegotiatePrice('');
                  }}
                  className="btn-secondary flex-1"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleNegotiate}
                  className="btn-primary flex-1"
                >
                  发送议价
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookingDetail;
