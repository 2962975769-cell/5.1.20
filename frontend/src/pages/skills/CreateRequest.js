import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { skillsAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaArrowLeft, FaMapMarkerAlt, FaDollarSign, FaClock, FaUsers, FaTag, FaSave } from 'react-icons/fa';
import { toast } from 'react-toastify';

function CreateRequest() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    tags: '',
    budget_min: '',
    budget_max: '',
    urgency: 'normal',
    is_crowdsourced: false,
    max_collaborators: 1,
    latitude: user?.latitude || null,
    longitude: user?.longitude || null,
    location_name: user?.location_name || '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await skillsAPI.getCategories();
        setCategories(response.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch categories:', error);
      }
    };

    fetchCategories();
  }, []);

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.title.trim()) {
      newErrors.title = '请输入需求标题';
    } else if (formData.title.length < 5) {
      newErrors.title = '标题至少需要5个字符';
    }
    
    if (!formData.description.trim()) {
      newErrors.description = '请输入需求描述';
    } else if (formData.description.length < 20) {
      newErrors.description = '描述至少需要20个字符';
    }
    
    if (!formData.category) {
      newErrors.category = '请选择需求分类';
    }
    
    if (formData.budget_min && formData.budget_max && Number(formData.budget_min) > Number(formData.budget_max)) {
      newErrors.budget = '最低预算不能高于最高预算';
    }
    
    if (formData.is_crowdsourced && (!formData.max_collaborators || formData.max_collaborators < 2)) {
      newErrors.max_collaborators = '众包需求至少需要2个合作者';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast.error('请检查表单填写是否正确');
      return;
    }
    
    setLoading(true);
    
    try {
      const requestData = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        category: formData.category,
        tags: formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(t => t) : [],
        budget_min: formData.budget_min ? Number(formData.budget_min) : null,
        budget_max: formData.budget_max ? Number(formData.budget_max) : null,
        urgency: formData.urgency,
        is_crowdsourced: formData.is_crowdsourced,
        max_collaborators: formData.is_crowdsourced ? Number(formData.max_collaborators) : 1,
        latitude: formData.latitude,
        longitude: formData.longitude,
        location_name: formData.location_name,
      };
      
      const response = await skillsAPI.createRequest(requestData);
      toast.success('需求发布成功！');
      navigate(`/requests/${response.data.request.id}`);
    } catch (error) {
      console.error('Failed to create request:', error);
      toast.error(error.response?.data?.error || '发布失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const getCurrentLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setFormData(prev => ({
            ...prev,
            latitude,
            longitude,
            location_name: `当前位置 (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
          }));
          toast.success('位置获取成功');
        },
        (error) => {
          toast.error('无法获取位置信息');
        }
      );
    } else {
      toast.error('您的浏览器不支持地理位置服务');
    }
  };

  return (
    <div className="page-container max-w-4xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-secondary-600 hover:text-primary-600 mb-6"
      >
        <FaArrowLeft />
        <span>返回</span>
      </button>

      <div className="card p-8">
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">发布新需求</h1>
        <p className="text-secondary-600 mb-8">
          详细描述您的需求，让更多技能提供者看到并帮助您
        </p>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-6">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-secondary-700 mb-2">
                需求标题 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="例如：需要初中数学家教老师"
                className={`input-field ${errors.title ? 'border-red-500 focus:ring-red-500' : ''}`}
              />
              {errors.title && <p className="text-red-500 text-sm mt-1">{errors.title}</p>}
              <p className="text-secondary-500 text-sm mt-1">
                简洁明了地描述您的需求（5-100字）
              </p>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-secondary-700 mb-2">
                需求描述 <span className="text-red-500">*</span>
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={6}
                placeholder="详细描述您的需求，包括：需要什么服务、具体要求、时间安排等..."
                className={`input-field resize-none ${errors.description ? 'border-red-500 focus:ring-red-500' : ''}`}
              />
              {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
              <p className="text-secondary-500 text-sm mt-1">
                详细的描述能帮助技能提供者更好地了解您的需求（至少20字）
              </p>
            </div>

            <div>
              <label htmlFor="category" className="block text-sm font-medium text-secondary-700 mb-2">
                需求分类 <span className="text-red-500">*</span>
              </label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className={`input-field ${errors.category ? 'border-red-500 focus:ring-red-500' : ''}`}
              >
                <option value="">请选择分类</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              {errors.category && <p className="text-red-500 text-sm mt-1">{errors.category}</p>}
            </div>

            <div>
              <label htmlFor="tags" className="block text-sm font-medium text-secondary-700 mb-2">
                <FaTag className="inline mr-1" />
                标签（用逗号分隔）
              </label>
              <input
                type="text"
                id="tags"
                name="tags"
                value={formData.tags}
                onChange={handleChange}
                placeholder="例如：初中数学, 家教, 一对一"
                className="input-field"
              />
              <p className="text-secondary-500 text-sm mt-1">
                添加相关标签可以让更多人找到您的需求
              </p>
            </div>
          </div>

          <hr className="border-secondary-200" />

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-secondary-900">预算与时间</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="budget_min" className="block text-sm font-medium text-secondary-700 mb-2">
                  <FaDollarSign className="inline mr-1" />
                  最低预算（元）
                </label>
                <input
                  type="number"
                  id="budget_min"
                  name="budget_min"
                  value={formData.budget_min}
                  onChange={handleChange}
                  min="0"
                  placeholder="例如：100"
                  className="input-field"
                />
              </div>
              
              <div>
                <label htmlFor="budget_max" className="block text-sm font-medium text-secondary-700 mb-2">
                  最高预算（元）
                </label>
                <input
                  type="number"
                  id="budget_max"
                  name="budget_max"
                  value={formData.budget_max}
                  onChange={handleChange}
                  min="0"
                  placeholder="例如：200"
                  className="input-field"
                />
              </div>
            </div>
            
            {errors.budget && <p className="text-red-500 text-sm">{errors.budget}</p>}

            <div>
              <label htmlFor="urgency" className="block text-sm font-medium text-secondary-700 mb-2">
                <FaClock className="inline mr-1" />
                紧急程度
              </label>
              <select
                id="urgency"
                name="urgency"
                value={formData.urgency}
                onChange={handleChange}
                className="input-field"
              >
                <option value="normal">普通</option>
                <option value="high">高</option>
                <option value="urgent">紧急</option>
              </select>
            </div>
          </div>

          <hr className="border-secondary-200" />

          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-secondary-900">位置信息</h2>
            
            <div className="flex items-center gap-3 mb-4">
              <button
                type="button"
                onClick={getCurrentLocation}
                className="btn-outline flex items-center gap-2"
              >
                <FaMapMarkerAlt />
                <span>获取当前位置</span>
              </button>
            </div>

            <div>
              <label htmlFor="location_name" className="block text-sm font-medium text-secondary-700 mb-2">
                位置名称
              </label>
              <input
                type="text"
                id="location_name"
                name="location_name"
                value={formData.location_name}
                onChange={handleChange}
                placeholder="例如：北京市朝阳区"
                className="input-field"
              />
              <p className="text-secondary-500 text-sm mt-1">
                提供位置信息可以帮助您找到附近的技能提供者
              </p>
            </div>
          </div>

          <hr className="border-secondary-200" />

          <div className="space-y-6">
            <div className="flex items-start gap-3 p-4 bg-primary-50 rounded-lg">
              <input
                type="checkbox"
                id="is_crowdsourced"
                name="is_crowdsourced"
                checked={formData.is_crowdsourced}
                onChange={handleChange}
                className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500 border-secondary-300 rounded"
              />
              <div>
                <label htmlFor="is_crowdsourced" className="font-medium text-secondary-900">
                  <FaUsers className="inline mr-1" />
                  这是一个众包需求
                </label>
                <p className="text-secondary-600 text-sm mt-1">
                  众包需求允许多个技能提供者协作完成复杂任务
                </p>
              </div>
            </div>

            {formData.is_crowdsourced && (
              <div>
                <label htmlFor="max_collaborators" className="block text-sm font-medium text-secondary-700 mb-2">
                  最多合作者数量
                </label>
                <input
                  type="number"
                  id="max_collaborators"
                  name="max_collaborators"
                  value={formData.max_collaborators}
                  onChange={handleChange}
                  min="2"
                  max="20"
                  className="input-field"
                />
                {errors.max_collaborators && (
                  <p className="text-red-500 text-sm mt-1">{errors.max_collaborators}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary flex-1"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <LoadingSpinner size="sm" />
                  <span>发布中...</span>
                </>
              ) : (
                <>
                  <FaSave />
                  <span>发布需求</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateRequest;
