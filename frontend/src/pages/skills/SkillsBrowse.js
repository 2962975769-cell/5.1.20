import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { skillsAPI } from '../../services/api';
import SkillCard from '../../components/common/SkillCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaSearch, FaFilter, FaSortAmountDown } from 'react-icons/fa';

function SkillsBrowse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [skills, setSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  
  const [filters, setFilters] = useState({
    keyword: searchParams.get('keyword') || '',
    category: searchParams.get('category') || '',
    sortBy: 'rating',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [skillsResponse, categoriesResponse] = await Promise.all([
          skillsAPI.getSkills({
            keyword: filters.keyword,
            category: filters.category,
          }),
          skillsAPI.getCategories(),
        ]);
        
        setSkills(skillsResponse.data.skills || []);
        setCategories(categoriesResponse.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch skills:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [filters.keyword, filters.category]);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = {};
    if (filters.keyword) params.keyword = filters.keyword;
    if (filters.category) params.category = filters.category;
    setSearchParams(params);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getSortedSkills = () => {
    let sorted = [...skills];
    
    switch (filters.sortBy) {
      case 'rating':
        sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'name':
        sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      case 'category':
        sorted.sort((a, b) => (a.category || '').localeCompare(b.category || ''));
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

  const sortedSkills = getSortedSkills();

  return (
    <div className="page-container">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">浏览技能</h1>
        <p className="text-secondary-600">发现社区中的各种技能服务</p>
      </div>

      <div className="card p-6 mb-8">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-secondary-400" />
              <input
                type="text"
                value={filters.keyword}
                onChange={(e) => handleFilterChange('keyword', e.target.value)}
                placeholder="搜索技能（如：家教、编程、维修）"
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
            
            <button type="submit" className="btn-primary">
              搜索
            </button>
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
                    <option value="rating">按评分</option>
                    <option value="name">按名称</option>
                    <option value="category">按分类</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>

      <div className="flex justify-between items-center mb-6">
        <p className="text-secondary-600">
          找到 <span className="font-semibold text-secondary-900">{sortedSkills.length}</span> 个技能
        </p>
        
        <div className="flex items-center gap-2 text-sm text-secondary-600">
          <FaSortAmountDown />
          <span>
            {filters.sortBy === 'rating' ? '按评分排序' : 
             filters.sortBy === 'name' ? '按名称排序' : '按分类排序'}
          </span>
        </div>
      </div>

      {sortedSkills.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedSkills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <div className="w-24 h-24 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaSearch className="text-4xl text-secondary-400" />
          </div>
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">
            未找到相关技能
          </h3>
          <p className="text-secondary-600 mb-6">
            尝试使用其他关键词或调整筛选条件
          </p>
          <button
            onClick={() => setFilters({ keyword: '', category: '', sortBy: 'rating' })}
            className="btn-outline"
          >
            清除所有筛选
          </button>
        </div>
      )}
    </div>
  );
}

export default SkillsBrowse;
