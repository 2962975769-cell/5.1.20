import { useState, useEffect } from 'react';
import { usersAPI, paymentsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaCoins, FaPlus, FaMinus, FaArrowUp, FaArrowDown, FaCreditCard, FaExchangeAlt, FaHistory } from 'react-icons/fa';
import { toast } from 'react-toastify';

function MyCredits() {
  const [credits, setCredits] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [addAmount, setAddAmount] = useState('');
  const [transferData, setTransferData] = useState({
    recipient_id: '',
    amount: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [creditsResponse, transactionsResponse] = await Promise.all([
          usersAPI.getMyCredits(),
          usersAPI.getMyTransactions(),
        ]);
        
        setCredits(creditsResponse.data);
        setTransactions(transactionsResponse.data || []);
      } catch (error) {
        console.error('Failed to fetch credits:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleAddCredits = async () => {
    if (!addAmount || Number(addAmount) <= 0) {
      toast.error('请输入有效的金额');
      return;
    }

    try {
      const response = await paymentsAPI.createPaymentIntent({
        amount: Number(addAmount),
      });

      toast.info('支付功能需要配置 Stripe API 密钥后才能使用');
      console.log('Payment intent created:', response.data);
      
      setShowAddModal(false);
      setAddAmount('');
    } catch (error) {
      console.error('Failed to create payment intent:', error);
      toast.error('创建支付失败');
    }
  };

  const handleTransfer = async () => {
    if (!transferData.recipient_id || !transferData.amount || Number(transferData.amount) <= 0) {
      toast.error('请填写完整的转账信息');
      return;
    }

    if (Number(transferData.amount) > (credits?.available_credits || 0)) {
      toast.error('余额不足');
      return;
    }

    try {
      await paymentsAPI.transferCredits({
        recipient_id: transferData.recipient_id,
        amount: Number(transferData.amount),
      });

      toast.success('转账成功！');
      setShowTransferModal(false);
      setTransferData({ recipient_id: '', amount: '' });

      const [creditsResponse, transactionsResponse] = await Promise.all([
        usersAPI.getMyCredits(),
        usersAPI.getMyTransactions(),
      ]);
      setCredits(creditsResponse.data);
      setTransactions(transactionsResponse.data || []);
    } catch (error) {
      console.error('Failed to transfer credits:', error);
      toast.error(error.response?.data?.error || '转账失败');
    }
  };

  const transactionTypeText = {
    credit: '收入',
    debit: '支出',
    transfer_in: '转入',
    transfer_out: '转出',
  };

  const transactionTypeColors = {
    credit: 'text-green-600',
    debit: 'text-red-600',
    transfer_in: 'text-green-600',
    transfer_out: 'text-red-600',
  };

  const transactionTypeIcons = {
    credit: <FaPlus className="text-green-600" />,
    debit: <FaMinus className="text-red-600" />,
    transfer_in: <FaArrowDown className="text-green-600" />,
    transfer_out: <FaArrowUp className="text-red-600" />,
  };

  const formatDateTime = (timestamp) => {
    if (!timestamp) return '未知';
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN');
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
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">我的积分</h1>
        <p className="text-secondary-600">管理您的积分和交易记录</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card p-6 text-center">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FaCoins className="text-yellow-500 text-2xl" />
          </div>
          <div className="text-4xl font-bold text-secondary-900 mb-1">
            {credits?.available_credits || 0}
          </div>
          <div className="text-secondary-500">可用积分</div>
        </div>

        <div className="card p-6 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FaPlus className="text-green-500 text-2xl" />
          </div>
          <div className="text-4xl font-bold text-secondary-900 mb-1">
            {credits?.total_credits || 0}
          </div>
          <div className="text-secondary-500">累计积分</div>
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">快捷操作</h3>
          <div className="space-y-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <FaCreditCard />
              <span>充值积分</span>
            </button>
            <button
              onClick={() => setShowTransferModal(true)}
              className="btn-outline w-full flex items-center justify-center gap-2"
            >
              <FaExchangeAlt />
              <span>转账积分</span>
            </button>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
            <FaHistory />
            <span>交易记录</span>
          </h2>
        </div>

        {transactions.length > 0 ? (
          <div className="divide-y divide-secondary-200">
            {transactions.map((transaction, index) => (
              <div key={index} className="flex items-center justify-between py-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-secondary-100 rounded-full flex items-center justify-center">
                    {transactionTypeIcons[transaction.transaction_type] || <FaCoins className="text-secondary-500" />}
                  </div>
                  <div>
                    <div className="font-medium text-secondary-900">
                      {transaction.description || transactionTypeText[transaction.transaction_type] || '交易'}
                    </div>
                    <div className="text-sm text-secondary-500">
                      {formatDateTime(transaction.created_at)}
                    </div>
                  </div>
                </div>
                <div className={`text-lg font-bold ${
                  transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {transaction.amount > 0 ? '+' : ''}{transaction.amount}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <FaHistory className="text-4xl text-secondary-300 mx-auto mb-4" />
            <p className="text-secondary-600">暂无交易记录</p>
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-secondary-900 mb-6 flex items-center gap-2">
              <FaPlus className="text-green-500" />
              <span>充值积分</span>
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  充值金额
                </label>
                <input
                  type="number"
                  min="1"
                  value={addAmount}
                  onChange={(e) => setAddAmount(e.target.value)}
                  placeholder="请输入充值金额"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[50, 100, 200, 500].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setAddAmount(amount.toString())}
                    className={`p-3 rounded-lg border transition-colors ${
                      addAmount === amount.toString()
                        ? 'border-primary-500 bg-primary-50 text-primary-600'
                        : 'border-secondary-200 hover:border-primary-300'
                    }`}
                  >
                    <div className="font-bold">{amount}</div>
                    <div className="text-xs text-secondary-500">积分</div>
                  </button>
                ))}
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800">
                <p>⚠️ 提示：支付功能需要配置 Stripe API 密钥后才能使用。当前仅为演示模式。</p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setAddAmount('');
                  }}
                  className="btn-secondary flex-1"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleAddCredits}
                  className="btn-primary flex-1"
                >
                  充值
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTransferModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-secondary-900 mb-6 flex items-center gap-2">
              <FaExchangeAlt className="text-primary-500" />
              <span>转账积分</span>
            </h3>

            <div className="space-y-4">
              <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                <div className="text-sm text-primary-600">当前可用余额</div>
                <div className="text-2xl font-bold text-primary-600">
                  {credits?.available_credits || 0} 积分
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  接收方用户ID
                </label>
                <input
                  type="text"
                  value={transferData.recipient_id}
                  onChange={(e) => setTransferData(prev => ({ ...prev, recipient_id: e.target.value }))}
                  placeholder="请输入接收方用户ID"
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  转账金额
                </label>
                <input
                  type="number"
                  min="1"
                  max={credits?.available_credits || 0}
                  value={transferData.amount}
                  onChange={(e) => setTransferData(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="请输入转账金额"
                  className="input-field"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowTransferModal(false);
                    setTransferData({ recipient_id: '', amount: '' });
                  }}
                  className="btn-secondary flex-1"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleTransfer}
                  className="btn-primary flex-1"
                >
                  确认转账
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyCredits;
