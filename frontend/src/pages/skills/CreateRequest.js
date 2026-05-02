import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { skillsAPI } from '../../services/api';
import { extractErrorInfo, handleApiError } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import useGeolocation from '../../hooks/useGeolocation';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaArrowLeft, FaMapMarkerAlt, FaDollarSign, FaClock, FaUsers, FaTag, FaSave, FaSync, FaEdit, FaCheck, FaTimes, FaSpinner } from 'react-icons/fa';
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
  const [manualLatitude, setManualLatitude] = useState(user?.latitude?.toString() || '');
  const [manualLongitude, setManualLongitude] = useState(user?.longitude?.toString() || '');
  const [manualLocationName, setManualLocationName] = useState(user?.location_name || '');

  const {
    location,
    status: geoStatus,
    error: geoError,
    isManualMode,
    setIsManualMode,
    hasLocation,
    getCurrentPosition,
    setManualLocation,
  } = useGeolocation({ timeout: 15000 });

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

  useEffect(() => {
    if (hasLocation) {
      setFormData(prev => ({
        ...prev,
        latitude: location.latitude,
        longitude: location.longitude,
        location_name: location.locationName || prev.location_name,
      }));
    }
  }, [location, hasLocation]);

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.title.trim()) {
      newErrors.title = '请输入需求标题';
    } else if (formData.title.length < 5) {
      newErrors.title = '标题至少需要5个字符';
    } else if (formData.title.length > 200) {
      newErrors.title = '标题最多200个字符';
    }
    
    if (!formData.description.trim()) {
      newErrors.description = '请输入需求描述';
    } else if (formData.description.length < 20) {
      newErrors.description = '描述至少需要20个字符';
    } else if (formData.description.length > 5000) {
      newErrors.description = '描述最多5000个字符';
    }
    
    if (!formData.category) {
      newErrors.category = '请选择需求分类';
    }
    
    if (formData.budget_min && formData.budget_max) {
      const min = Number(formData.budget_min);
      const max = Number(formData.budget_max);
      if (isNaN(min) || min < 0) {
        newErrors.budget_min = '最低预算必须为非负数';
      }
      if (isNaN(max) || max < 0) {
        newErrors.budget_max = '最高预算必须为非负数';
      }
      if (!isNaN(min) && !isNaN(max) && min > max) {
        newErrors.budget = '最低预算不能高于最高预算';
      }
    }
    
    if (formData.is_crowdsourced && (!formData.max_collaborators || formData.max_collaborators < 2)) {
      newErrors.max_collaborators = '众包需求至少需要2个合作者';
    }
    
    if (isManualMode && (manualLatitude || manualLongitude)) {
      const hasLat = manualLatitude !== '';
      const hasLng = manualLongitude !== '';
      
      if (hasLat !== hasLng) {
        newErrors.coordinates = '纬度和经度必须同时提供或同时为空';
      } else if (hasLat && hasLng) {
        const lat = parseFloat(manualLatitude);
        const lng = parseFloat(manualLongitude);
        
        if (isNaN(lat) || lat < -90 || lat > 90) {
          newErrors.latitude = '纬度值必须在-90到90之间';
        }
        
        if (isNaN(lng) || lng < -180 || lng > 180) {
          newErrors.longitude = '经度值必须在-180到180之间';
        }
      }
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
    
    if (isManualMode && manualLatitude && manualLongitude) {
      const lat = parseFloat(manualLatitude);
      const lng = parseFloat(manualLongitude);
      setManualLocation({
        latitude: lat,
        longitude: lng,
        locationName: manualLocationName || `自定义位置 (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      });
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
        latitude: isManualMode 
          ? (manualLatitude ? parseFloat(manualLatitude) : null)
          : formData.latitude,
        longitude: isManualMode
          ? (manualLongitude ? parseFloat(manualLongitude) : null)
          : formData.longitude,
        location_name: isManualMode 
          ? (manualLocationName || null)
          : (formData.location_name || null),
      };
      
      const response = await skillsAPI.createRequest(requestData);
      toast.success('需求发布成功！');
      navigate(`/requests/${response.data.request.id}`);
    } catch (error) {
      const errorInfo = extractErrorInfo(error);
      console.error('Failed to create request:', error);
      
      if (errorInfo.details && typeof errorInfo.details === 'object') {
        const fieldErrors = {};
        Object.entries(errorInfo.details).forEach(([key, value]) => {
          fieldErrors[key] = Array.isArray(value) ? value[0] : value;
        });
        setErrors(prev => ({ ...prev, ...fieldErrors }));
      }
      
      toast.error(errorInfo.message || '发布失败，请重试');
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

  const handleGetLocation = () => {
    getCurrentPosition();
  };

  const handleUseManual = () => {
    setIsManualMode(true);
    setManualLatitude(formData.latitude?.toString() || '');
    setManualLongitude(formData.longitude?.toString() || '');
    setManualLocationName(formData.location_name || '');
  };

  const getGeoStatusIcon = () => {
    switch (geoStatus) {
      case 'loading':
        return <FaSpinner className="animate-spin text-primary-500" />;
      case 'success':
        return <FaCheck className="text-green-500" />;
      case 'error':
      case 'timeout':
      case 'denied':
      case 'unavailable':
        return <FaTimes className="text-red-500" />;
      default:
        return null;
    }
  };

  const getGeoStatusText = () => {
    switch (geoStatus) {
      case 'idle':
        return '点击按钮获取当前位置';
      case 'loading':
        return '正在获取位置...';
      case 'success':
        return `位置: ${location.locationName || `${location.latitude?.toFixed(4)}, ${location.longitude?.toFixed(4)}`}`;
      case 'timeout':
        return '获取位置超时';
      case 'denied':
        return '位置权限被拒绝';
      case 'unavailable':
        return '位置服务不可用';
      case 'error':
        return geoError || '获取位置失败';
      default:
        return '';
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
                简洁明了地描述您的需求（5-200字）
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
                详细的描述能帮助技能提供者更好地了解您的需求（至少20字，最多5000字）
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
                  className={`input-field ${errors.budget_min ? 'border-red-500 focus:ring-red-500' : ''}`}
                />
                {errors.budget_min && <p className="text-red-500 text-sm mt-1">{errors.budget_min}</p>}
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
                  className={`input-field ${errors.budget_max ? 'border-red-500 focus:ring-red-500' : ''}`}
                />
                {errors.budget_max && <p className="text-red-500 text-sm mt-1">{errors.budget_max}</p>}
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
            
            {!isManualMode ? (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={geoStatus === 'loading'}
                    className="btn-outline flex items-center gap-2"
                  >
                    <FaSync className={geoStatus === 'loading' ? 'animate-spin' : ''} />
                    <span>{geoStatus === 'loading' ? '获取位置中...' : '获取当前位置'}</span>
                  </button>
                </div>

                {geoStatus !== 'idle' && (
                  <div className={`flex items-center gap-2 p-3 rounded-lg ${
                    geoStatus === 'success' 
                      ? 'bg-green-50 border border-green-200' 
                      : 'bg-red-50 border border-red-200'
                  }`}>
                    {getGeoStatusIcon()}
                    <span className={`text-sm ${
                      geoStatus === 'success' ? 'text-green-700' : 'text-red-700'
                    }`}>
                      {getGeoStatusText()}
                    </span>
                  </div>
                )}

                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleUseManual}
                    className="text-primary-600 hover:text-primary-500 text-sm flex items-center justify-center gap-1 mx-auto"
                  >
                    <FaEdit />
                    <span>或者手动输入位置</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-medium text-secondary-700">手动输入位置</h4>
                  <button
                    type="button"
                    onClick={() => setIsManualMode(false)}
                    className="text-primary-600 hover:text-primary-500 text-sm flex items-center gap-1"
                  >
                    <FaSync />
                    <span>自动获取位置</span>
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
                    value={manualLocationName}
                    onChange={(e) => {
                      setManualLocationName(e.target.value);
                    }}
                    placeholder="例如：北京市朝阳区"
                    className="input-field"
                  />
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-sm text-secondary-600 mb-3">
                    可选：输入经纬度坐标以获得更精确的位置匹配
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="manualLatitude" className="block text-sm font-medium text-secondary-700 mb-2">
                        纬度 <span className="text-secondary-400">(-90 ~ 90)</span>
                      </label>
                      <input
                        type="number"
                        id="manualLatitude"
                        step="any"
                        value={manualLatitude}
                        onChange={(e) => {
                          setManualLatitude(e.target.value);
                          if (errors.latitude) {
                            setErrors(prev => ({ ...prev, latitude: '' }));
                          }
                        }}
                        className={`input-field ${errors.latitude ? 'border-red-500 focus:ring-red-500' : ''}`}
                        placeholder="例如：39.9042"
                      />
                      {errors.latitude && <p className="text-red-500 text-sm mt-1">{errors.latitude}</p>}
                    </div>
                    <div>
                      <label htmlFor="manualLongitude" className="block text-sm font-medium text-secondary-700 mb-2">
                        经度 <span className="text-secondary-400">(-180 ~ 180)</span>
                      </label>
                      <input
                        type="number"
                        id="manualLongitude"
                        step="any"
                        value={manualLongitude}
                        onChange={(e) => {
                          setManualLongitude(e.target.value);
                          if (errors.longitude) {
                            setErrors(prev => ({ ...prev, longitude: '' }));
                          }
                        }}
                        className={`input-field ${errors.longitude ? 'border-red-500 focus:ring-red-500' : ''}`}
                        placeholder="例如：116.4074"
                      />
                      {errors.longitude && <p className="text-red-500 text-sm mt-1">{errors.longitude}</p>}
                    </div>
                  </div>
                  {errors.coordinates && <p className="text-red-500 text-sm mt-2">{errors.coordinates}</p>}
                </div>
              </>
            )}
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
