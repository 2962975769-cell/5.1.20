import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { skillsAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import RequestCard from '../../components/common/RequestCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaSearch, FaFilter, FaPlus, FaSortAmountDown } from 'react-icons/fa';

function RequestsBrowse() {
  const { isAuthenticated } = useAuthStore();
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  
  const [filters, setFilters] = useState({
    keyword: '',
    category: '',
    status: 'open',
    sortBy: 'created_at',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [requestsResponse, categoriesResponse] = await Promise.all([
          skillsAPI.getRequests({
            keyword: filters.keyword,
            category: filters.category,
            status: filters.status,
          }),
          skillsAPI.getCategories(),
        ]);
        
        setRequests(requestsResponse.data.requests || []);
        setCategories(categoriesResponse.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch requests:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [filters.keyword, filters.category, filters.status]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getSortedRequests = () => {
    let sorted = [...requests];
    
    switch (filters.sortBy) {
      case 'created_at':
        sorted.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
        break;
      case 'budget_high':
        sorted.sort((a, b) => (b.budget_max || 0) - (a.budget_max || 0));
        break;
      case 'budget_low':
        sorted.sort((a, b) => (a.budget_min || 0) - (b.budget_min || 0));
        break;
      default:
        break;
    }
    
    return sorted;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  const sortedRequests = getSortedRequests();

  return (
    <div className="page-container">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900 mb-2">浏览需求</h1>
          <p className="text-secondary-600">发现社区中的技能需求，提供您的服务</p>
        </div>
        
        {isAuthenticated && (
          <Link to="/requests/create" className="btn-primary mt-4 md:mt-0 flex items-center justify-center gap-2">
            <FaPlus />
            <span>发布需求</span>
          </Link>
        )}
      </div>

      <div className="card p-6 mb-8">
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-secondary-400" />
              <input
                type="text"
                value={filters.keyword}
                onChange={(e) => handleFilterChange('keyword', e.target.value)}
                placeholder="搜索需求（如：家教、维修、编程）"
                className="input-field pl-12"
              />
            </div>
            
            <select
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
              className="input-field md:w-48"
            >
              <option value="">所有分类</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="input-field md:w-40"
            >
              <option value="open">进行中</option>
              <option value="in_progress">处理中</option>
              <option value="completed">已完成</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 text-secondary-600 hover:text-primary-600"
          >
            <FaFilter />
            <span>高级筛选</span>
          </button>

          {showFilters && (
            <div className="pt-4 border-t border-secondary-200">
              <div className="flex flex-col sm:flex-row gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    排序方式
                  </label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                    className="input-field"
                  >
                    <option value="created_at">最新发布</option>
                    <option value="budget_high">预算从高到低</option>
                    <option value="budget_low">预算从低到高</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center mb-6">
        <p className="text-secondary-600">
          找到 <span className="font-semibold text-secondary-900">{sortedRequests.length}</span> 个需求
        </p>
        
        <div className="flex items-center gap-2 text-sm text-secondary-600">
          <FaSortAmountDown />
          <span>
            {filters.sortBy === 'created_at' ? '最新发布' : 
             filters.sortBy === 'budget_high' ? '预算从高到低' : '预算从低到高'}
          </span>
        </div>
      </div>

      {sortedRequests.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sortedRequests.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <div className="w-24 h-24 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaSearch className="text-4xl text-secondary-400" />
          </div>
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">
            未找到相关需求
          </h3>
          <p className="text-secondary-600 mb-6">
            尝试使用其他关键词或调整筛选条件
          </p>
          {isAuthenticated && (
            <Link to="/requests/create" className="btn-primary inline-flex items-center gap-2">
              <FaPlus />
              <span>发布新需求</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default RequestsBrowse;
