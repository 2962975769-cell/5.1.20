import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { bookingsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaCalendar, FaUser, FaStar, FaArrowRight, FaClock, FaCheck, FaTimes } from 'react-icons/fa';

function MyBookings() {
  const [role, setRole] = useState('client');
  const [status, setStatus] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBookings = async () => {
      setLoading(true);
      try {
        const response = await bookingsAPI.getMyBookings({
          role,
          status: status || undefined,
        });
        setBookings(response.data.bookings || []);
      } catch (error) {
        console.error('Failed to fetch bookings:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [role, status]);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">我的预约</h1>
        <p className="text-secondary-600">管理您的预约和服务</p>
      </div>

      <div className="card p-6 mb-8">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex gap-2">
            <button
              onClick={() => setRole('client')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                role === 'client'
                  ? 'bg-primary-500 text-white'
                  : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
              }`}
            >
              我是客户
            </button>
            <button
              onClick={() => setRole('provider')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                role === 'provider'
                  ? 'bg-primary-500 text-white'
                  : 'bg-secondary-100 text-secondary-600 hover:bg-secondary-200'
              }`}
            >
              我是提供者
            </button>
          </div>

          <div className="flex-1 sm:flex-none">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-field sm:w-48"
            >
              <option value="">全部状态</option>
              <option value="pending">待确认</option>
              <option value="confirmed">已确认</option>
              <option value="completed">已完成</option>
              <option value="cancelled">已取消</option>
            </select>
          </div>
        </div>
      </div>

      {bookings.length > 0 ? (
        <div className="space-y-4">
          {bookings.map((item) => (
            <div key={item.booking?.id} className="card p-6">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-4">
                    <Link to={`/users/${item.other_party?.id}`} className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center">
                        {item.other_party?.avatar_url ? (
                          <img
                            src={item.other_party.avatar_url}
                            alt={item.other_party.username}
                            className="w-14 h-14 rounded-full object-cover"
                          />
                        ) : (
                          <FaUser className="text-primary-500 text-xl" />
                        )}
                      </div>
                    </Link>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Link
                          to={`/users/${item.other_party?.id}`}
                          className="text-lg font-semibold text-secondary-900 hover:text-primary-600"
                        >
                          {item.other_party?.first_name || item.other_party?.username}
                        </Link>
                        <span className={`badge ${statusColors[item.booking?.status]}`}>
                          {statusText[item.booking?.status] || item.booking?.status}
                        </span>
                      </div>
                      
                      {item.other_party?.rating !== undefined && (
                        <div className="flex items-center gap-1 text-sm text-secondary-600 mb-2">
                          <FaStar className="text-yellow-400" />
                          <span>{item.other_party.rating?.toFixed(1) || '0.0'}</span>
                          <span className="text-secondary-400">({item.other_party.review_count || 0} 评价)</span>
                        </div>
                      )}
                      
                      {item.skill && (
                        <div className="text-sm text-secondary-600">
                          <span className="font-medium">服务：</span>
                          <Link to={`/skills/${item.skill?.id}`} className="text-primary-600 hover:underline">
                            {item.skill?.name}
                          </Link>
                          <span className="text-secondary-400 mx-2">·</span>
                          <span>{item.skill?.category}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                    <div className="flex items-center gap-2 text-secondary-600">
                      <FaClock className="text-primary-500" />
                      <div>
                        <div className="text-secondary-500">开始时间</div>
                        <div className="font-medium text-secondary-900">
                          {formatDateTime(item.booking?.start_time)}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 text-secondary-600">
                      <FaClock className="text-primary-500" />
                      <div>
                        <div className="text-secondary-500">时长</div>
                        <div className="font-medium text-secondary-900">
                          {item.booking?.duration_minutes} 分钟
                        </div>
                      </div>
                    </div>
                    
                    {item.booking?.total_amount !== undefined && (
                      <div className="flex items-center gap-2 text-secondary-600">
                        <div>
                          <div className="text-secondary-500">费用</div>
                          <div className="font-bold text-lg text-primary-600">
                            ¥{item.booking?.total_amount?.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2 lg:w-48">
                  <Link
                    to={`/bookings/${item.booking?.id}`}
                    className="btn-primary text-center flex items-center justify-center gap-2"
                  >
                    <span>查看详情</span>
                    <FaArrowRight className="text-sm" />
                  </Link>
                  
                  {item.booking?.status === 'confirmed' && role === 'client' && (
                    <button
                      onClick={async () => {
                        try {
                          await bookingsAPI.completeBooking(item.booking.id);
                          window.location.reload();
                        } catch (error) {
                          console.error('Failed to complete booking:', error);
                        }
                      }}
                      className="btn-secondary flex items-center justify-center gap-2"
                    >
                      <FaCheck />
                      <span>确认完成</span>
                    </button>
                  )}
                  
                  {item.booking?.status === 'pending' && role === 'provider' && (
                    <button
                      onClick={async () => {
                        try {
                          await bookingsAPI.acceptBooking(item.booking.id);
                          window.location.reload();
                        } catch (error) {
                          console.error('Failed to accept booking:', error);
                        }
                      }}
                      className="btn-primary flex items-center justify-center gap-2"
                    >
                      <FaCheck />
                      <span>接受预约</span>
                    </button>
                  )}
                  
                  {item.booking?.status === 'pending' && (
                    <button
                      onClick={async () => {
                        try {
                          await bookingsAPI.cancelBooking(item.booking.id);
                          window.location.reload();
                        } catch (error) {
                          console.error('Failed to cancel booking:', error);
                        }
                      }}
                      className="btn-danger flex items-center justify-center gap-2"
                    >
                      <FaTimes />
                      <span>取消预约</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <div className="w-24 h-24 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaCalendar className="text-4xl text-secondary-400" />
          </div>
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">
            暂无预约记录
          </h3>
          <p className="text-secondary-600 mb-6">
            {role === 'client' 
              ? '浏览技能并预约您需要的服务' 
              : '还没有用户预约您的服务'}
          </p>
          <Link to="/skills" className="btn-primary inline-flex items-center gap-2">
            <FaSearch />
            <span>浏览技能</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default MyBookings;
