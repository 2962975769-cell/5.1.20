import { Link } from 'react-router-dom';
import { FaStar, FaMapMarkerAlt, FaUser } from 'react-icons/fa';

function SkillCard({ skill, provider, distance, matchScore }) {
  return (
    <div className="card p-6 hover:scale-105 transition-transform duration-200">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-bold text-secondary-900 mb-1">
            {skill?.name || '技能名称'}
          </h3>
          <span className="badge badge-info text-xs">
            {skill?.category || '分类'}
          </span>
        </div>
        {matchScore && (
          <div className="text-right">
            <div className="text-2xl font-bold text-primary-500">
              {matchScore.total_score}
            </div>
            <div className="text-xs text-secondary-500">匹配分数</div>
          </div>
        )}
      </div>
      
      <p className="text-secondary-600 text-sm mb-4 line-clamp-2">
        {skill?.description || '暂无描述'}
      </p>
      
      {skill?.tags && skill.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {skill.tags.slice(0, 3).map((tag, index) => (
            <span key={index} className="text-xs px-2 py-1 bg-secondary-100 text-secondary-700 rounded-full">
              {tag}
            </span>
          ))}
        </div>
      )}
      
      {provider && (
        <div className="border-t border-secondary-200 pt-4 mt-4">
          <div className="flex items-center justify-between">
            <Link to={`/users/${provider.id}`} className="flex items-center gap-2 hover:opacity-80">
              <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                {provider.avatar_url ? (
                  <img 
                    src={provider.avatar_url} 
                    alt={provider.username}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <FaUser className="text-primary-500" />
                )}
              </div>
              <div>
                <div className="font-medium text-secondary-900">
                  {provider.first_name || provider.username}
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <FaStar className="text-yellow-400" />
                  <span>{provider.rating?.toFixed(1) || '0.0'}</span>
                  <span className="text-secondary-400">({provider.review_count || 0})</span>
                </div>
              </div>
            </Link>
            
            <div className="text-right">
              {skill?.hourly_rate && (
                <div className="text-lg font-bold text-primary-600">
                  ¥{skill.hourly_rate}/小时
                </div>
              )}
              {distance !== undefined && (
                <div className="flex items-center gap-1 text-sm text-secondary-500">
                  <FaMapMarkerAlt className="text-xs" />
                  <span>{distance} km</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <div className="mt-4">
        <Link 
          to={skill?.id ? `/skills/${skill.id}` : '#'}
          className="btn-outline w-full text-center block"
        >
          查看详情
        </Link>
      </div>
    </div>
  );
}

export default SkillCard;
