import { api } from '../../api/client';

export const rentalService = {
  // --- PROPERTIES ---
  getProperties: async () => {
    try {
      const res = await api.getProperties();
      return res?.data || res?.properties || (Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('getProperties error:', err.message);
      return [];
    }
  },

  addProperty: async (propertyData) => {
    const payload =
      typeof propertyData === 'string'
        ? { name: propertyData.trim() }
        : propertyData;
    const res = await api.createProperty(payload);
    return res?.data || res?.property || res;
  },

  updateProperty: async (propertyId, propertyData) => {
    const res = await api.updateProperty(propertyId, propertyData);
    return res?.data || res?.property || res;
  },

  deleteProperty: async (propertyId) => {
    const res = await api.deleteProperty(propertyId);
    return res?.data || res;
  },

  // --- ROOMS ---
  getRoomById: async (roomId) => {
    const res = await api.getRoomById(roomId);
    return res?.data || res?.room || res;
  },

  getRoomDetails: async (propertyId, roomId) => {
    const targetId = roomId || propertyId;
    const res = await api.getRoomById(targetId);
    return res?.data || res?.room || res;
  },

  addRoom: async (roomData) => {
    const res = await api.createRoom(roomData);
    return res?.data || res?.room || res;
  },

  updateRoom: async (roomId, roomData) => {
    const res = await api.updateRoom(roomId, roomData);
    return res?.data || res?.room || res;
  },

  deleteRoom: async (roomId) => {
    const res = await api.deleteRoom(roomId);
    return res?.data || res;
  },

  // --- TENANCIES ---
  requestTenancyLink: (code) => api.requestTenancyLink(code),
  getTenantRequests: () => api.getTenantRequests(),
  cancelTenantRequest: (id) => api.cancelTenantRequest(id),
  getTenantActiveRentals: async () => {
    try {
      const res = await api.getTenantActiveRentals();
      return res?.data || res?.rentals || (Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('getTenantActiveRentals error:', err.message);
      return [];
    }
  },
  getOwnerPendingRequests: () => api.getOwnerPendingRequests(),
  acceptTenancyRequest: (id) => api.acceptTenancyRequest(id),
  declineTenancyRequest: (id) => api.declineTenancyRequest(id),

  // --- RECEIPTS & PAYMENT SETTLEMENT ---
  getReceipts: async (page = 1, limit = 50) => {
    try {
      const res = await api.getReceipts(page, limit);
      // Resilient check across different response structures
      return res?.data || res?.receipts || (Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('getReceipts error:', err.message);
      return [];
    }
  },

  createReceipt: async (billData) => {
    const res = await api.generateReceipt(billData);
    return res?.data || res?.receipt || res;
  },

  updateReceiptStatus: async (receiptId, status) => {
    const res = await api.updateReceiptStatus(receiptId, status);
    return res?.data || res?.receipt || res;
  },

  settleReceiptPayment: async (receiptId, transactionMeta = {}) => {
    // Allows marking receipt paid after direct UPI verification or owner approval
    const res = await api.updateReceiptStatus(receiptId, 'paid');
    return res?.data || res?.receipt || res;
  },

  updateReceipt: async (receiptId, billData) => {
    const res = await api.updateReceipt(receiptId, billData);
    return res?.data || res?.receipt || res;
  },

  deleteReceipt: async (receiptId) => {
    const res = await api.deleteReceipt(receiptId);
    return res?.data || res;
  },

  // --- DASHBOARD AGGREGATION ---
  getOwnerDashboardStats: async () => {
    try {
      const [propertiesRes, receiptsRes] = await Promise.all([
        api.getProperties(),
        api.getReceipts(1, 100),
      ]);

      return {
        properties: propertiesRes?.data || propertiesRes?.properties || (Array.isArray(propertiesRes) ? propertiesRes : []),
        receipts: receiptsRes?.data || receiptsRes?.receipts || (Array.isArray(receiptsRes) ? receiptsRes : []),
      };
    } catch (err) {
      console.error('getOwnerDashboardStats error:', err.message);
      throw err;
    }
  },
};

export const rentalServices = rentalService;
export default rentalService;