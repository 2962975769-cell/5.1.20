import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaUser, FaEnvelope, FaLock, FaSpinner, FaMapMarkerAlt, FaPhone, FaInfoCircle } from 'react-icons/fa';
import useAuthStore from '../../store/useAuthStore';
import { toast } from 'react-toastify';

function Register() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    bio: '',
    latitude: null,
    longitude: null,
    locationName: '',
  });
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState(1);
  const { register, isLoading, error: authError } = useAuthStore();
  const navigate = useNavigate();

  const validateStep1 = () => {
    const newErrors = {};
    
    if (!formData.username) {
      newErrors.username = '请输入用户名';
    } else if (formData.username.length < 3) {
      newErrors.username = '用户名至少需要3个字符';
    }
    
    if (!formData.email) {
      newErrors.email = '请输入邮箱地址';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = '请输入有效的邮箱地址';
    }
    
    if (!formData.password) {
      newErrors.password = '请输入密码';
    } else if (formData.password.length < 6) {
      newErrors.password = '密码至少需要6个字符';
    }
    
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = '请确认密码';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = '两次输入的密码不一致';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors = {};
    
    if (!formData.firstName) {
      newErrors.firstName = '请输入名字';
    }
    
    if (!formData.lastName) {
      newErrors.lastName = '请输入姓氏';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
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
            locationName: `当前位置 (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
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

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const userData = {
      username: formData.username,
      email: formData.email,
      password: formData.password,
      first_name: formData.firstName,
      last_name: formData.lastName,
      phone: formData.phone,
      bio: formData.bio,
      latitude: formData.latitude,
      longitude: formData.longitude,
      location_name: formData.locationName,
    };
    
    const result = await register(userData);
    
    if (result.success) {
      toast.success('注册成功！欢迎加入技能交换平台');
      navigate('/');
    } else {
      toast.error(result.error || '注册失败');
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-secondary-100 py-12 px-4">
      <div className="max-w-2xl w-full">
        <div className="card p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 gradient-bg rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FaUser className="text-white text-2xl" />
            </div>
            <h1 className="text-3xl font-bold text-secondary-900">创建账户</h1>
            <p className="text-secondary-500 mt-2">加入技能交换平台，开始您的技能共享之旅</p>
          </div>

          <div className="flex items-center justify-center mb-8">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-medium transition-colors ${
                    s < step
                      ? 'bg-primary-500 text-white'
                      : s === step
                      ? 'bg-primary-500 text-white ring-4 ring-primary-200'
                      : 'bg-secondary-200 text-secondary-500'
                  }`}
                >
                  {s < step ? '✓' : s}
                </div>
                {s < 3 && (
                  <div
                    className={`w-16 sm:w-24 h-1 mx-2 transition-colors ${
                      s < step ? 'bg-primary-500' : 'bg-secondary-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="text-center mb-6">
            <h2 className="text-lg font-semibold text-secondary-900">
              {step === 1 && '账户信息'}
              {step === 2 && '个人资料'}
              {step === 3 && '位置设置'}
            </h2>
          </div>

          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-600 text-sm">{authError}</p>
            </div>
          )}

          <form onSubmit={step === 3 ? handleSubmit : (e) => e.preventDefault()} className="space-y-6">
            {step === 1 && (
              <>
                <div>
                  <label htmlFor="username" className="block text-sm font-medium text-secondary-700 mb-2">
                    用户名 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <FaUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                    <input
                      type="text"
                      id="username"
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      className={`input-field pl-10 ${errors.username ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="请输入用户名"
                    />
                  </div>
                  {errors.username && <p className="text-red-500 text-sm mt-1">{errors.username}</p>}
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-secondary-700 mb-2">
                    邮箱地址 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <FaEnvelope className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={`input-field pl-10 ${errors.email ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="请输入您的邮箱"
                    />
                  </div>
                  {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-secondary-700 mb-2">
                      密码 <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <FaLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                      <input
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={`input-field pl-10 ${errors.password ? 'border-red-500 focus:ring-red-500' : ''}`}
                        placeholder="请输入密码"
                      />
                    </div>
                    {errors.password && <p className="text-red-500 text-sm mt-1">{errors.password}</p>}
                  </div>

                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-secondary-700 mb-2">
                      确认密码 <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <FaLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                      <input
                        type="password"
                        id="confirmPassword"
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        className={`input-field pl-10 ${errors.confirmPassword ? 'border-red-500 focus:ring-red-500' : ''}`}
                        placeholder="请再次输入密码"
                      />
                    </div>
                    {errors.confirmPassword && <p className="text-red-500 text-sm mt-1">{errors.confirmPassword}</p>}
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="firstName" className="block text-sm font-medium text-secondary-700 mb-2">
                      名字 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="firstName"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleChange}
                      className={`input-field ${errors.firstName ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="请输入名字"
                    />
                    {errors.firstName && <p className="text-red-500 text-sm mt-1">{errors.firstName}</p>}
                  </div>

                  <div>
                    <label htmlFor="lastName" className="block text-sm font-medium text-secondary-700 mb-2">
                      姓氏 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="lastName"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleChange}
                      className={`input-field ${errors.lastName ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="请输入姓氏"
                    />
                    {errors.lastName && <p className="text-red-500 text-sm mt-1">{errors.lastName}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-secondary-700 mb-2">
                    电话号码
                  </label>
                  <div className="relative">
                    <FaPhone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="input-field pl-10"
                      placeholder="请输入电话号码 (可选)"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bio" className="block text-sm font-medium text-secondary-700 mb-2">
                    个人简介
                  </label>
                  <div className="relative">
                    <FaInfoCircle className="absolute left-3 top-3 text-secondary-400" />
                    <textarea
                      id="bio"
                      name="bio"
                      value={formData.bio}
                      onChange={handleChange}
                      rows={4}
                      className="input-field pl-10 resize-none"
                      placeholder="介绍一下您自己，您的技能或兴趣爱好 (可选)"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <FaInfoCircle className="text-blue-500 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-blue-800">为什么需要位置信息？</h4>
                      <p className="text-sm text-blue-700 mt-1">
                        我们使用您的位置信息来提供附近的技能提供者和需求匹配。
                        您的位置只会用于匹配服务，不会公开显示给其他用户。
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={getCurrentLocation}
                    className="btn-outline w-full flex items-center justify-center gap-2"
                  >
                    <FaMapMarkerAlt />
                    <span>获取当前位置</span>
                  </button>

                  <div className="text-center text-secondary-500 text-sm">
                    或者手动输入位置信息
                  </div>

                  <div>
                    <label htmlFor="locationName" className="block text-sm font-medium text-secondary-700 mb-2">
                      位置名称
                    </label>
                    <div className="relative">
                      <FaMapMarkerAlt className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" />
                      <input
                        type="text"
                        id="locationName"
                        name="locationName"
                        value={formData.locationName}
                        onChange={handleChange}
                        className="input-field pl-10"
                        placeholder="例如：北京市朝阳区"
                      />
                    </div>
                  </div>

                  {formData.latitude && formData.longitude && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-secondary-700 mb-2">
                          纬度
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={formData.latitude}
                          disabled
                          className="input-field bg-secondary-50 text-secondary-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-secondary-700 mb-2">
                          经度
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={formData.longitude}
                          disabled
                          className="input-field bg-secondary-50 text-secondary-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="flex gap-4 pt-4">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="btn-secondary flex-1"
                >
                  上一步
                </button>
              )}
              
              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className={`btn-primary ${step === 1 ? 'flex-1' : 'flex-1'}`}
                >
                  下一步
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary flex-1 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      <span>注册中...</span>
                    </>
                  ) : (
                    '完成注册'
                  )}
                </button>
              )}
            </div>
          </form>

          <div className="mt-8 text-center">
            <p className="text-secondary-600">
              已有账户？{' '}
              <Link to="/login" className="font-medium text-primary-600 hover:text-primary-500">
                立即登录
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Register;
