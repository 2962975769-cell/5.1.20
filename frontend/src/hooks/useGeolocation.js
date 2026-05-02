import { useState, useCallback } from 'react';
import { toast } from 'react-toastify';

export const GEOLOCATION_TIMEOUT = 10000;

export const LocationStatus = {
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCESS: 'success',
  ERROR: 'error',
  TIMEOUT: 'timeout',
  DENIED: 'denied',
  UNAVAILABLE: 'unavailable',
};

export function useGeolocation(options = {}) {
  const { timeout = GEOLOCATION_TIMEOUT, enableHighAccuracy = true } = options;
  
  const [location, setLocation] = useState({
    latitude: null,
    longitude: null,
    locationName: '',
  });
  
  const [status, setStatus] = useState(LocationStatus.IDLE);
  const [error, setError] = useState(null);
  const [isManualMode, setIsManualMode] = useState(false);

  const getCurrentPosition = useCallback(() => {
    setStatus(LocationStatus.LOADING);
    setError(null);
    setIsManualMode(false);
    
    if (!('geolocation' in navigator)) {
      setStatus(LocationStatus.UNAVAILABLE);
      setError('您的浏览器不支持地理位置服务');
      toast.warn('浏览器不支持地理位置服务，请手动输入位置');
      setIsManualMode(true);
      return;
    }
    
    const geoOptions = {
      enableHighAccuracy,
      timeout,
      maximumAge: 0,
    };
    
    let timeoutId = null;
    let hasResponded = false;
    
    const handleSuccess = (position) => {
      if (hasResponded) return;
      hasResponded = true;
      
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      
      const { latitude, longitude } = position.coords;
      
      setLocation({
        latitude,
        longitude,
        locationName: `当前位置 (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
      });
      setStatus(LocationStatus.SUCCESS);
      setError(null);
    };
    
    const handleError = (geoError) => {
      if (hasResponded) return;
      hasResponded = true;
      
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      
      let errorMessage = '无法获取位置信息';
      let errorStatus = LocationStatus.ERROR;
      
      switch (geoError.code) {
        case geoError.PERMISSION_DENIED:
          errorMessage = '您已拒绝位置访问权限';
          errorStatus = LocationStatus.DENIED;
          break;
        case geoError.POSITION_UNAVAILABLE:
          errorMessage = '位置信息不可用';
          errorStatus = LocationStatus.UNAVAILABLE;
          break;
        case geoError.TIMEOUT:
          errorMessage = '获取位置信息超时';
          errorStatus = LocationStatus.TIMEOUT;
          break;
        default:
          errorMessage = geoError.message || '获取位置信息时发生错误';
      }
      
      setStatus(errorStatus);
      setError(errorMessage);
      toast.warn(`${errorMessage}，您可以手动输入位置`);
      setIsManualMode(true);
    };
    
    timeoutId = setTimeout(() => {
      if (!hasResponded) {
        handleError({
          code: 3,
          message: '获取位置信息超时',
        });
      }
    }, timeout);
    
    try {
      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        handleError,
        geoOptions
      );
    } catch (err) {
      handleError({
        code: 0,
        message: err.message || '获取位置信息失败',
      });
    }
  }, [timeout, enableHighAccuracy]);

  const setManualLocation = useCallback(({ latitude, longitude, locationName }) => {
    let validLat = latitude;
    let validLng = longitude;
    
    if (latitude !== null && latitude !== undefined && latitude !== '') {
      const latNum = parseFloat(latitude);
      if (!isNaN(latNum) && latNum >= -90 && latNum <= 90) {
        validLat = latNum;
      } else {
        toast.error('纬度值必须在-90到90之间');
        return false;
      }
    } else {
      validLat = null;
    }
    
    if (longitude !== null && longitude !== undefined && longitude !== '') {
      const lngNum = parseFloat(longitude);
      if (!isNaN(lngNum) && lngNum >= -180 && lngNum <= 180) {
        validLng = lngNum;
      } else {
        toast.error('经度值必须在-180到180之间');
        return false;
      }
    } else {
      validLng = null;
    }
    
    if ((validLat === null) !== (validLng === null)) {
      toast.error('纬度和经度必须同时提供或同时为空');
      return false;
    }
    
    setLocation({
      latitude: validLat,
      longitude: validLng,
      locationName: locationName || '',
    });
    setIsManualMode(true);
    setStatus(LocationStatus.SUCCESS);
    setError(null);
    
    return true;
  }, []);

  const reset = useCallback(() => {
    setLocation({
      latitude: null,
      longitude: null,
      locationName: '',
    });
    setStatus(LocationStatus.IDLE);
    setError(null);
    setIsManualMode(false);
  }, []);

  const hasLocation = location.latitude !== null && location.longitude !== null;

  return {
    location,
    setLocation,
    status,
    error,
    isManualMode,
    setIsManualMode,
    hasLocation,
    getCurrentPosition,
    setManualLocation,
    reset,
    LocationStatus,
  };
}

export default useGeolocation;
