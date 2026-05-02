import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (userData) => api.post('/auth/register', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  getCurrentUser: () => api.get('/auth/me'),
  updateCurrentUser: (userData) => api.put('/auth/me', userData),
  checkUsername: (username) => api.get(`/auth/check-username?username=${encodeURIComponent(username)}`),
  checkEmail: (email) => api.get(`/auth/check-email?email=${encodeURIComponent(email)}`),
};

export const skillsAPI = {
  getCategories: () => api.get('/skills/categories'),
  getSkills: (params) => api.get('/skills/skills', { params }),
  getSkill: (skillId) => api.get(`/skills/skills/${skillId}`),
  createSkill: (skillData) => api.post('/skills/skills', skillData),
  
  getMySkills: () => api.get('/skills/my-skills'),
  addMySkill: (skillData) => api.post('/skills/my-skills', skillData),
  updateMySkill: (skillId, skillData) => api.put(`/skills/my-skills/${skillId}`, skillData),
  removeMySkill: (skillId) => api.delete(`/skills/my-skills/${skillId}`),
  
  getRequests: (params) => api.get('/skills/requests', { params }),
  getRequest: (requestId) => api.get(`/skills/requests/${requestId}`),
  getMyRequests: (params) => api.get('/skills/my-requests', { params }),
  createRequest: (requestData) => api.post('/skills/requests', requestData),
  updateRequest: (requestId, requestData) => api.put(`/skills/requests/${requestId}`, requestData),
  joinRequest: (requestId, data) => api.post(`/skills/requests/${requestId}/join`, data),
  updateCollaboratorStatus: (requestId, collaboratorId, data) => 
    api.put(`/skills/requests/${requestId}/collaborators/${collaboratorId}/status`, data),
};

export const usersAPI = {
  getUserProfile: (userId) => api.get(`/users/${userId}`),
  getUserReviews: (userId) => api.get(`/users/${userId}/reviews`),
  getUserSkills: (userId) => api.get(`/users/${userId}/skills`),
  searchUsers: (params) => api.get('/users/search', { params }),
  
  getMyReviews: () => api.get('/users/me/reviews'),
  getMyTransactions: () => api.get('/users/me/transactions'),
  getMyCredits: () => api.get('/users/me/credits'),
  addCredits: (data) => api.post('/users/me/credits/add', data),
};

export const matchingAPI = {
  matchProviders: (data) => api.post('/matching/providers', data),
  matchRequests: (data) => api.post('/matching/requests', data),
  getRecommendations: (params) => api.get('/matching/recommendations', { params }),
};

export const bookingsAPI = {
  getTimeSlots: (userId, params) => api.get(`/bookings/time-slots/${userId}`, { params }),
  checkConflict: (data) => api.post('/bookings/check-conflict', data),
  
  createBooking: (bookingData) => api.post('/bookings/', bookingData),
  getBooking: (bookingId) => api.get(`/bookings/${bookingId}`),
  getMyBookings: (params) => api.get('/bookings/my-bookings', { params }),
  
  negotiateBooking: (bookingId, data) => api.post(`/bookings/${bookingId}/negotiate`, data),
  acceptBooking: (bookingId) => api.post(`/bookings/${bookingId}/accept`),
  cancelBooking: (bookingId) => api.post(`/bookings/${bookingId}/cancel`),
  completeBooking: (bookingId) => api.post(`/bookings/${bookingId}/complete`),
  addReview: (bookingId, data) => api.post(`/bookings/${bookingId}/review`, data),
};

export const paymentsAPI = {
  getConfig: () => api.get('/payments/config'),
  createPaymentIntent: (data) => api.post('/payments/create-payment-intent', data),
  confirmPayment: (data) => api.post('/payments/confirm-payment', data),
  createBookingPayment: (data) => api.post('/payments/create-booking-payment', data),
  transferCredits: (data) => api.post('/payments/transfer-credits', data),
};

export const tasksAPI = {
  getQueueStatus: () => api.get('/tasks/queue-status'),
  sendNotification: (data) => api.post('/tasks/send-notification', data),
  getNotifications: (params) => api.get('/tasks/notifications', { params }),
  markNotificationRead: (notificationId) => 
    api.post(`/tasks/notifications/${notificationId}/read`),
  scheduleBookingReminder: (data) => api.post('/tasks/schedule-booking-reminder', data),
  processMatchNotifications: () => api.post('/tasks/process-match-notifications'),
};

export const webrtcAPI = {
  createRoom: (data) => api.post('/webrtc/rooms', data),
  getRoom: (roomId) => api.get(`/webrtc/rooms/${roomId}`),
  joinRoom: (roomId) => api.post(`/webrtc/rooms/${roomId}/join`),
  sendOffer: (roomId, data) => api.post(`/webrtc/rooms/${roomId}/offer`, data),
  sendAnswer: (roomId, data) => api.post(`/webrtc/rooms/${roomId}/answer`, data),
  sendIceCandidate: (roomId, data) => api.post(`/webrtc/rooms/${roomId}/ice-candidate`, data),
  getSignals: (roomId, params) => api.get(`/webrtc/rooms/${roomId}/signals`, { params }),
  closeRoom: (roomId) => api.delete(`/webrtc/rooms/${roomId}`),
  getIncomingCalls: () => api.get('/webrtc/incoming-calls'),
  sendSignal: (data) => api.post('/webrtc/signal', data),
  getPendingSignals: () => api.get('/webrtc/signals'),
};

export default api;
