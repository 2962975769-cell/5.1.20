import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaSearch, FaUsers, FaHandshake, FaStar, FaMapMarkerAlt, FaArrowRight, FaExchangeAlt, FaClock, FaCoins } from 'react-icons/fa';
import { skillsAPI, matchingAPI } from '../services/api';
import SkillCard from '../components/common/SkillCard';
import RequestCard from '../components/common/RequestCard';
import LoadingSpinner from '../components/common/LoadingSpinner';

function Home() {
  const [popularSkills, setPopularSkills] = useState([]);
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [skillsResponse, requestsResponse, categoriesResponse] = await Promise.all([
          skillsAPI.getSkills(),
          skillsAPI.getRequests({ status: 'open' }),
          skillsAPI.getCategories(),
        ]);
        
        setPopularSkills(skillsResponse.data.skills?.slice(0, 6) || []);
        setRecentRequests(requestsResponse.data.requests?.slice(0, 4) || []);
        setCategories(categoriesResponse.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.append('keyword', searchQuery);
    if (selectedCategory) params.append('category', selectedCategory);
    window.location.href = `/skills?${params.toString()}`;
  };

  const features = [
    {
      icon: <FaSearch className="text-3xl text-primary-500" />,
      title: '智能匹配',
      description: '基于地理位置和技能标签的智能推荐系统，帮您快速找到合适的技能提供者或需求。'
    },
    {
      icon: <FaHandshake className="text-3xl text-primary-500" />,
      title: 'P2P协作',
      description: '点对点协作模式，让技能交换更加直接高效，支持实时议价和预约。'
    },
    {
      icon: <FaClock className="text-3xl text-primary-500" />,
      title: '动态时间槽',
      description: '可视化时间槽管理，避免预约冲突，灵活安排您的技能服务时间。'
    },
    {
      icon: <FaCoins className="text-3xl text-primary-500" />,
      title: '积分体系',
      description: '通过提供服务获得积分，用积分兑换所需技能，构建社区生态。'
    },
    {
      icon: <FaUsers className="text-3xl text-primary-500" />,
      title: '需求众包',
      description: '复杂任务可以发起众包，多人协作完成，提高效率和质量。'
    },
    {
      icon: <FaStar className="text-3xl text-primary-500" />,
      title: '评价系统',
      description: '完善的评价和信用体系，确保服务质量和交易安全。'
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  return (
    <div>
      <section className="relative bg-gradient-to-br from-primary-600 via-primary-500 to-green-400 text-white py-20">
        <div className="absolute inset-0 bg-black opacity-10" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">
              社区共享技能交换平台
            </h1>
            <p className="text-xl text-green-100 mb-10">
              基于P2P协作与地域化服务理念，让技能共享更加简单高效。
              提供您的专长，获取您需要的服务。
            </p>
            
            <form onSubmit={handleSearch} className="bg-white rounded-2xl shadow-xl p-4 max-w-2xl mx-auto">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 relative">
                  <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索技能（如：家教、维修、编程）"
                    className="input-field pl-12 py-3"
                  />
                </div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="input-field sm:w-48 py-3"
                >
                  <option value="">所有分类</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn-primary py-3 px-8 whitespace-nowrap"
                >
                  搜索
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { number: '10,000+', label: '活跃用户' },
              { number: '500+', label: '技能分类' },
              { number: '50,000+', label: '成功交易' },
              { number: '98%', label: '好评率' }
            ].map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-4xl font-bold gradient-text mb-2">{stat.number}</div>
                <div className="text-secondary-600">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-secondary-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-secondary-900 mb-4">为什么选择我们？</h2>
            <p className="text-secondary-600 max-w-2xl mx-auto">
              我们提供全方位的技能交换服务，让您轻松找到所需或分享所长
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="card p-6 hover:shadow-xl transition-shadow">
                <div className="mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-secondary-900 mb-3">{feature.title}</h3>
                <p className="text-secondary-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {popularSkills.length > 0 && (
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center mb-12">
              <div>
                <h2 className="text-3xl font-bold text-secondary-900 mb-2">热门技能</h2>
                <p className="text-secondary-600">发现社区中最受欢迎的技能服务</p>
              </div>
              <Link to="/skills" className="flex items-center gap-2 text-primary-600 hover:text-primary-700 font-medium">
                查看全部
                <FaArrowRight className="text-sm" />
              </Link>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {popularSkills.map((skill) => (
                <SkillCard key={skill.id} skill={skill} />
              ))}
            </div>
          </div>
        </section>
      )}

      {recentRequests.length > 0 && (
        <section className="py-16 bg-secondary-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center mb-12">
              <div>
                <h2 className="text-3xl font-bold text-secondary-900 mb-2">最新需求</h2>
                <p className="text-secondary-600">浏览社区中的技能需求，提供您的服务</p>
              </div>
              <Link to="/requests" className="flex items-center gap-2 text-primary-600 hover:text-primary-700 font-medium">
                查看全部
                <FaArrowRight className="text-sm" />
              </Link>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recentRequests.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-20 gradient-bg text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold mb-6">准备好开始了吗？</h2>
          <p className="text-xl text-green-100 mb-10">
            加入我们的技能交换社区，分享您的专长，获取您需要的服务。
            注册即可获得100积分奖励！
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="bg-white text-primary-600 px-8 py-4 rounded-lg font-semibold hover:bg-green-50 transition-colors">
              免费注册
            </Link>
            <Link to="/skills" className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors">
              浏览技能
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
