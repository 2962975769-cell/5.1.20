import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { skillsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaTags, FaPlus, FaEdit, FaTrash, FaCheck, FaTimes } from 'react-icons/fa';
import { toast } from 'react-toastify';

function MySkills() {
  const [skills, setSkills] = useState([]);
  const [allSkills, setAllSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);
  
  const [addForm, setAddForm] = useState({
    skill_id: '',
    proficiency: 'intermediate',
    hourly_rate: '',
    is_available: true,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [mySkillsResponse, skillsResponse, categoriesResponse] = await Promise.all([
          skillsAPI.getMySkills(),
          skillsAPI.getSkills(),
          skillsAPI.getCategories(),
        ]);
        
        setSkills(mySkillsResponse.data.skills || []);
        setAllSkills(skillsResponse.data.skills || []);
        setCategories(categoriesResponse.data.categories || []);
      } catch (error) {
        console.error('Failed to fetch skills:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleAddSkill = async (e) => {
    e.preventDefault();
    
    if (!addForm.skill_id) {
      toast.error('请选择一个技能');
      return;
    }
    
    try {
      await skillsAPI.addMySkill({
        skill_id: addForm.skill_id,
        proficiency: addForm.proficiency,
        hourly_rate: addForm.hourly_rate ? Number(addForm.hourly_rate) : null,
        is_available: addForm.is_available,
      });
      
      toast.success('技能添加成功！');
      setShowAddModal(false);
      
      const response = await skillsAPI.getMySkills();
      setSkills(response.data.skills || []);
      
      setAddForm({
        skill_id: '',
        proficiency: 'intermediate',
        hourly_rate: '',
        is_available: true,
      });
    } catch (error) {
      console.error('Failed to add skill:', error);
      toast.error(error.response?.data?.error || '添加失败');
    }
  };

  const handleRemoveSkill = async (skillId) => {
    if (!window.confirm('确定要移除这个技能吗？')) {
      return;
    }
    
    try {
      await skillsAPI.removeMySkill(skillId);
      toast.success('技能已移除');
      setSkills(skills.filter(s => s.skill?.id !== skillId));
    } catch (error) {
      console.error('Failed to remove skill:', error);
      toast.error('移除失败');
    }
  };

  const handleToggleAvailability = async (skillId, currentAvailability) => {
    try {
      await skillsAPI.updateMySkill(skillId, {
        is_available: !currentAvailability,
      });
      
      setSkills(skills.map(s => {
        if (s.skill?.id === skillId) {
          return {
            ...s,
            relation: { ...s.relation, is_available: !currentAvailability }
          };
        }
        return s;
      }));
      
      toast.success(currentAvailability ? '技能已设为不可用' : '技能已设为可用');
    } catch (error) {
      console.error('Failed to update skill:', error);
      toast.error('更新失败');
    }
  };

  const proficiencyText = {
    beginner: '入门',
    intermediate: '中级',
    advanced: '高级',
    expert: '专家',
  };

  const proficiencyColors = {
    beginner: 'badge-warning',
    intermediate: 'badge-info',
    advanced: 'badge-success',
    expert: 'badge-success',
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
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900 mb-2">我的技能</h1>
          <p className="text-secondary-600">管理您的技能，设置可提供的服务</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary mt-4 md:mt-0 flex items-center justify-center gap-2"
        >
          <FaPlus />
          <span>添加技能</span>
        </button>
      </div>

      {skills.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {skills.map((item) => (
            <div key={item.skill?.id} className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-xl font-semibold text-secondary-900">
                    {item.skill?.name}
                  </h3>
                  <span className="badge badge-info text-xs mt-1">
                    {item.skill?.category}
                  </span>
                </div>
                <button
                  onClick={() => handleToggleAvailability(item.skill?.id, item.relation?.is_available)}
                  className={`p-2 rounded-lg transition-colors ${
                    item.relation?.is_available
                      ? 'bg-green-100 text-green-600 hover:bg-green-200'
                      : 'bg-red-100 text-red-600 hover:bg-red-200'
                  }`}
                  title={item.relation?.is_available ? '设为不可用' : '设为可用'}
                >
                  {item.relation?.is_available ? <FaCheck /> : <FaTimes />}
                </button>
              </div>

              <p className="text-secondary-600 text-sm mb-4 line-clamp-2">
                {item.skill?.description}
              </p>

              {item.skill?.tags && item.skill.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {item.skill.tags.slice(0, 3).map((tag, index) => (
                    <span key={index} className="text-xs px-2 py-1 bg-secondary-100 text-secondary-700 rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 mb-4 pt-4 border-t border-secondary-200">
                <span className={`badge ${proficiencyColors[item.relation?.proficiency]}`}>
                  {proficiencyText[item.relation?.proficiency] || item.relation?.proficiency}
                </span>
                
                {item.relation?.hourly_rate && (
                  <span className="text-lg font-semibold text-primary-600">
                    ¥{item.relation.hourly_rate}/小时
                  </span>
                )}
                
                <span className={`badge ${item.relation?.is_available ? 'badge-success' : 'badge-danger'}`}>
                  {item.relation?.is_available ? '可提供' : '暂不提供'}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleRemoveSkill(item.skill?.id)}
                  className="btn-danger text-sm py-1.5 px-3 flex items-center gap-1"
                >
                  <FaTrash className="text-xs" />
                  移除
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <div className="w-24 h-24 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaTags className="text-4xl text-secondary-400" />
          </div>
          <h3 className="text-xl font-semibold text-secondary-900 mb-2">
            您还没有添加任何技能
          </h3>
          <p className="text-secondary-600 mb-6">
            添加您的技能，让有需要的人找到您
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary inline-flex items-center gap-2"
          >
            <FaPlus />
            添加第一个技能
          </button>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-secondary-900 mb-6">添加技能</h3>
            
            <form onSubmit={handleAddSkill} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  选择技能 <span className="text-red-500">*</span>
                </label>
                <select
                  value={addForm.skill_id}
                  onChange={(e) => setAddForm(prev => ({ ...prev, skill_id: e.target.value }))}
                  className="input-field"
                  required
                >
                  <option value="">请选择技能</option>
                  {allSkills.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name} ({skill.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  熟练程度 <span className="text-red-500">*</span>
                </label>
                <select
                  value={addForm.proficiency}
                  onChange={(e) => setAddForm(prev => ({ ...prev, proficiency: e.target.value }))}
                  className="input-field"
                >
                  <option value="beginner">入门</option>
                  <option value="intermediate">中级</option>
                  <option value="advanced">高级</option>
                  <option value="expert">专家</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  每小时收费（元）
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={addForm.hourly_rate}
                  onChange={(e) => setAddForm(prev => ({ ...prev, hourly_rate: e.target.value }))}
                  placeholder="例如：100"
                  className="input-field"
                />
                <p className="text-secondary-500 text-sm mt-1">
                  留空表示价格面议或免费提供
                </p>
              </div>

              <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <input
                  type="checkbox"
                  id="is_available"
                  checked={addForm.is_available}
                  onChange={(e) => setAddForm(prev => ({ ...prev, is_available: e.target.checked }))}
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-secondary-300 rounded"
                />
                <label htmlFor="is_available" className="text-sm text-secondary-700">
                  立即可用（勾选表示现在可以提供该服务）
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary flex-1"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1"
                >
                  添加技能
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default MySkills;
