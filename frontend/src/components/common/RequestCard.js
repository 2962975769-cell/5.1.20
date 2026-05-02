import { Link } from 'react-router-dom';
import { FaMapMarkerAlt, FaUsers, FaDollarSign, FaClock } from 'react-icons/fa';

function RequestCard({ request, requester, matchedSkill }) {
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
    <div className="card p-6">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-secondary-900 mb-2">
            {request?.title || '需求标题'}
          </h3>
          <div className="flex items-center gap-3">
            <span className={`badge ${statusColors[request?.status] || 'badge-info'}`}>
              {statusText[request?.status] || '未知'}
            </span>
            <span className="text-sm text-secondary-500">
              {request?.category || '分类'}
            </span>
          </div>
        </div>
        
        {request?.is_crowdsourced && (
          <div className="flex items-center gap-1 text-primary-500">
            <FaUsers className="text-sm" />
            <span className="text-sm font-medium">众包</span>
          </div>
        )}
      </div>
      
      <p className="text-secondary-600 text-sm mb-4 line-clamp-3">
        {request?.description || '暂无描述'}
      </p>
      
      {request?.tags && request.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {request.tags.slice(0, 4).map((tag, index) => (
            <span key={index} className="text-xs px-2 py-1 bg-secondary-100 text-secondary-700 rounded-full">
              {tag}
            </span>
          ))}
        </div>
      )}
      
      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        {(request?.budget_min !== undefined || request?.budget_max !== undefined) && (
          <div className="flex items-center gap-2 text-secondary-600">
            <FaDollarSign className="text-primary-500" />
            <span>
              ¥{request.budget_min || '0'} - ¥{request.budget_max || '无上限'}
            </span>
          </div>
        )}
        
        {request?.urgency && (
          <div className="flex items-center gap-2 text-secondary-600">
            <FaClock className={request.urgency === 'urgent' ? 'text-red-500' : 'text-secondary-500'} />
            <span>
              {request.urgency === 'urgent' ? '紧急' : request.urgency === 'high' ? '高' : '普通'}
            </span>
          </div>
        )}
        
        {request?.location_name && (
          <div className="flex items-center gap-2 text-secondary-600 col-span-2">
            <FaMapMarkerAlt className="text-primary-500" />
            <span>{request.location_name}</span>
          </div>
        )}
        
        {request?.is_crowdsourced && request?.max_collaborators && (
          <div className="flex items-center gap-2 text-secondary-600">
            <FaUsers className="text-primary-500" />
            <span>最多 {request.max_collaborators} 人</span>
          </div>
        )}
      </div>
      
      {requester && (
        <div className="border-t border-secondary-200 pt-4 mt-4">
          <div className="flex items-center justify-between">
            <Link to={`/users/${requester.id}`} className="flex items-center gap-2 hover:opacity-80">
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                {requester.avatar_url ? (
                  <img 
                    src={requester.avatar_url} 
                    alt={requester.username}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="text-primary-500 text-sm font-medium">
                    {requester.first_name?.[0] || requester.username[0]}
                  </span>
                )}
              </div>
              <div>
                <div className="font-medium text-secondary-900 text-sm">
                  {requester.first_name || requester.username}
                </div>
                <div className="text-xs text-secondary-500">
                  评分: {requester.rating?.toFixed(1) || '0.0'}
                </div>
              </div>
            </Link>
            
            {matchedSkill && (
              <div className="text-right text-sm">
                <div className="text-secondary-500">匹配技能</div>
                <div className="font-medium text-primary-600">{matchedSkill.skill?.name}</div>
              </div>
            )}
          </div>
        </div>
      )}
      
      <div className="mt-4">
        <Link 
          to={request?.id ? `/requests/${request.id}` : '#'}
          className="btn-primary w-full text-center block"
        >
          查看详情
        </Link>
      </div>
    </div>
  );
}

export default RequestCard;
