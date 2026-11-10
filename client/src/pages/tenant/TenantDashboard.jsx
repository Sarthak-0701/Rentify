import React, { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '../../supabase/store/AuthStore';
import { rentalService } from '../../supabase/services/rentalServices';
import { supabase } from '../../supabase/client';
import LinkRentalRoom from '../../components/tenant/LinkRentalRoom';
import ActiveRentalsList from '../../components/tenant/ActiveRentalsList';
import OutstandingBillsList from '../../components/tenant/OutstandingBillsList';
import StatementDetailsModal from '../../components/tenant/StatementDetailsModal';
import { 
  AlertTriangle,
  X
} from 'lucide-react';
import html2canvas from 'html2canvas';

const TenantDashboard = () => {
  const profile = useAuthStore((state) => state.profile);
  const user = useAuthStore((state) => state.user);

  // Export voucher refs
  const exportReceiptRef = useRef(null);
  const exportActionRef = useRef(null);

  // States
  const [tenantCodeInput, setTenantCodeInput] = useState('');
  const [linkedCodes, setLinkedCodes] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [owners, setOwners] = useState({});
  const [loading, setLoading] = useState(true);
  const [linkLoading, setLinkLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Modal / Detail States
  const [activeModal, setActiveModal] = useState(null); // 'details' | null
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [selectedReceiptForExport, setSelectedReceiptForExport] = useState(null);

  // 1. Load active rentals, statements, and landlord UPI IDs directly from DB
  const fetchDashboardData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError(null);

      const [rentalsData, receiptsData] = await Promise.all([
        rentalService.getTenantActiveRentals(),
        rentalService.getReceipts(1, 100),
      ]);

      const activeRentals = (rentalsData || []).filter(
        (r) => r && r.properties && r.properties.id
      );

      // Build active IDs
      const activeRoomAndTenancyIds = new Set([
        ...activeRentals.map((r) => r.id),
        ...activeRentals.map((r) => r.tenancy_id).filter(Boolean),
      ]);

      // Map landlords directly from the verified backend rentals
      const ownerMap = {};
      activeRentals.forEach((r) => {
        const ownerId = r.properties?.owner_id;
        if (ownerId && !ownerMap[ownerId]) {
          ownerMap[ownerId] = {
            id: ownerId,
            full_name: r.properties.owner_name || 'Landlord',
            upi_id: r.properties.owner_upi || '',
          };
        }
      });

      // Filter receipts and attach owner metadata
      const validReceipts = (receiptsData || []).filter((rcpt) => {
        const rId = rcpt.room_id || rcpt.tenancies?.room_id;
        const tId = rcpt.tenancy_id || rcpt.tenancies?.id;
        return (
          (rId && activeRoomAndTenancyIds.has(rId)) ||
          (tId && activeRoomAndTenancyIds.has(tId))
        );
      });

      validReceipts.forEach((rcpt) => {
        const ownerInfo = ownerMap[rcpt.owner_id];
        if (ownerInfo) {
          rcpt.owner_upi = ownerInfo.upi_id || '';
          rcpt.owner_name = ownerInfo.full_name || 'Landlord';
        }
      });

      setRooms(activeRentals);
      setLinkedCodes(activeRentals.map((r) => r.tenant_code).filter(Boolean));
      setReceipts(validReceipts);
      setOwners(ownerMap);
    } catch (err) {
      console.error('Error initializing dashboard:', err);
      setError('Failed to load rental details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  // 2. Link room by submitting invite code request to landlord
  const handleLinkRoom = async (e) => {
    e.preventDefault();
    setError(null);
    const cleanedCode = tenantCodeInput.trim().toUpperCase();

    if (!cleanedCode) return;

    if (linkedCodes.includes(cleanedCode)) {
      showToast('You are already linked to this rental room.', 'error');
      return;
    }

    try {
      setLinkLoading(true);
      const res = await rentalService.requestTenancyLink(cleanedCode);
      setTenantCodeInput('');
      showToast(res.message || 'Room link request submitted! The owner will review your application.', 'success');
      await fetchDashboardData();
    } catch (err) {
      console.error('Error requesting room link:', err);
      showToast(err.message || 'Failed to submit room invite code.', 'error');
    } finally {
      setLinkLoading(false);
    }
  };

  // 3. Unlink room
  const handleUnlinkRoom = async () => {
    showToast("To unlink from an active room, please contact your landlord.", "info");
  };

  // 4. Download / Share statement
  const triggerExport = (receipt, action) => {
    setSelectedReceiptForExport(receipt);
    exportActionRef.current = action;
  };

  const executeDownload = async (receipt) => {
    if (!exportReceiptRef.current) return;
    const room = rooms.find((r) => r.id === receipt.room_id || r.tenancies?.room_id === receipt.room_id);
    try {
      const canvas = await html2canvas(exportReceiptRef.current, {
        backgroundColor: '#030712',
        scale: 2,
        logging: false,
      });
      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `receipt-room-${room?.room_number || 'unit'}-${receipt.billing_date}.png`;
      link.click();
      showToast("Statement downloaded successfully!", "success");
    } catch (err) {
      console.error('Error exporting statement:', err);
      showToast("Failed to export statement image: " + err.message, "error");
    }
  };

  const executeShare = async (receipt) => {
    if (!exportReceiptRef.current) return;
    const room = rooms.find((r) => r.id === receipt.room_id || r.tenancies?.room_id === receipt.room_id);
    try {
      const canvas = await html2canvas(exportReceiptRef.current, {
        backgroundColor: '#030712',
        scale: 2,
        logging: false,
      });
      
      canvas.toBlob(async (blob) => {
        if (!blob) {
          showToast("Failed to generate statement image for sharing.", "error");
          return;
        }
        
        const file = new File([blob], `receipt-room-${room?.room_number || 'room'}.png`, { type: 'image/png' });
        const text = `Rent receipt for Room ${room?.room_number} (${room?.properties?.name}) - Total: ₹${receipt.total_bill?.toLocaleString('en-IN')}`;
        
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Rent Receipt',
              text: text,
            });
          } catch (shareErr) {
            if (shareErr.name !== 'AbortError') {
              console.error('Error sharing:', shareErr);
              executeDownload(receipt);
            }
          }
        } else {
          showToast("Sharing not supported. Downloading receipt instead.", "info");
          executeDownload(receipt);
        }
      }, 'image/png');
    } catch (err) {
      console.error('Error sharing:', err);
      showToast("Failed to share receipt: " + err.message, "error");
    }
  };

  useEffect(() => {
    if (selectedReceiptForExport && exportActionRef.current) {
      const run = async () => {
        await new Promise((resolve) => setTimeout(resolve, 150));
        if (exportActionRef.current === 'download') {
          await executeDownload(selectedReceiptForExport);
        } else if (exportActionRef.current === 'share') {
          await executeShare(selectedReceiptForExport);
        }
        setSelectedReceiptForExport(null);
        exportActionRef.current = null;
      };
      run();
    }
  }, [selectedReceiptForExport]);

  // 5. Open statement details modal
  const openDetailsModal = (receipt) => {
    setSelectedReceipt(receipt);
    setActiveModal('details');
  };

  const closeDetailsModal = () => {
    setActiveModal(null);
    setSelectedReceipt(null);
  };

  // 6. Handle successful payment event from verification
  const handlePaymentSuccess = (receiptId, updatedReceipt) => {
    setReceipts((prevReceipts) =>
      prevReceipts.map((rcpt) =>
        rcpt.id === receiptId
          ? { ...rcpt, status: 'paid', paid_at: new Date().toISOString(), ...updatedReceipt }
          : rcpt
      )
    );
    showToast("Payment verified and marked as paid!", "success");
  };

  const getExportElectricityUnits = () => {
    if (!selectedReceiptForExport) return 0;
    return Math.max(0, Number(selectedReceiptForExport.new_reading || 0) - Number(selectedReceiptForExport.old_reading || 0));
  };

  const getExportElectricityTotal = () => {
    if (!selectedReceiptForExport) return 0;
    return getExportElectricityUnits() * Number(selectedReceiptForExport.electricity_rate || 0);
  };

  const getExportRoom = () => {
    if (!selectedReceiptForExport) return null;
    return rooms.find((r) => (
      r.id === selectedReceiptForExport.room_id ||
      r.tenancy_id === selectedReceiptForExport.tenancy_id ||
      r.id === selectedReceiptForExport.tenancies?.room_id
    ));
  };

  return (
    <div className="w-full flex flex-col gap-6 font-sans">
      {/* Top Banner Errors */}
      {error && (
        <div className="p-4 bg-app-danger-glow border border-app-danger-border rounded-xl flex items-center justify-between">
          <p className="text-sm text-app-danger flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-app-danger" />
            {error}
          </p>
          <button onClick={() => setError(null)} className="text-app-danger hover:text-app-danger/80 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Grid: Left (Linking + Rentals), Right (Outstanding Bills) */}
      <div className="grid gap-6 lg:grid-cols-5 items-start">
        {/* Left Column (Linking + Rentals list) */}
        <div className="lg:col-span-2 space-y-6">
          <LinkRentalRoom 
            tenantCodeInput={tenantCodeInput}
            setTenantCodeInput={setTenantCodeInput}
            handleLinkRoom={handleLinkRoom}
            linkLoading={linkLoading}
            linkedCodesCount={linkedCodes.length}
          />

          <ActiveRentalsList 
            rooms={rooms}
            owners={owners}
            handleUnlinkRoom={handleUnlinkRoom}
            loading={loading}
            linkedCodesCount={linkedCodes.length}
          />
        </div>

        {/* Right Column (Outstanding Bills) */}
        <div className="lg:col-span-3">
          <OutstandingBillsList 
            rooms={rooms}
            receipts={receipts}
            owners={owners}
            loading={loading}
            openDetailsModal={openDetailsModal}
          />
        </div>
      </div>

      {/* Detailed Modal Overlay */}
      {activeModal === 'details' && selectedReceipt && (
        <StatementDetailsModal 
          selectedReceipt={selectedReceipt}
          rooms={rooms}
          owners={owners}
          profile={profile}
          closeDetailsModal={closeDetailsModal}
          triggerExport={triggerExport}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* Hidden voucher for html2canvas statement capturing */}
      {selectedReceiptForExport && getExportRoom() && (
        <div style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
          <div 
            ref={exportReceiptRef}
            style={{
              width: '400px',
              padding: '32px',
              background: '#030712',
              border: '1px solid #1f2937',
              borderRadius: '16px',
              color: '#ffffff',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              boxSizing: 'border-box'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '1px solid #1f2937', paddingBottom: '16px' }}>
              <div>
                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#10b981' }}>Rentify.</span>
                <div style={{ fontSize: '10px', color: '#9ca3af', marginTop: '2px' }}>RENTAL STATEMENT</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ 
                  fontSize: '10px', 
                  background: selectedReceiptForExport.status?.toLowerCase() === 'paid' ? '#064e3b' : '#78350f', 
                  color: selectedReceiptForExport.status?.toLowerCase() === 'paid' ? '#6ee7b7' : '#fcd34d', 
                  padding: '4px 10px', 
                  borderRadius: '9999px', 
                  fontWeight: 'bold', 
                  border: selectedReceiptForExport.status?.toLowerCase() === 'paid' ? '1px solid #047857' : '#b45309' 
                }}>
                  {selectedReceiptForExport.status || 'Pending'}
                </span>
              </div>
            </div>

            {/* Details Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px', fontSize: '12px' }}>
              <div>
                <div style={{ color: '#6b7280', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase', marginBottom: '2px' }}>Property / Room</div>
                <div style={{ fontWeight: 'bold', color: '#e5e7eb' }}>{getExportRoom()?.properties?.name || 'N/A'}</div>
                <div style={{ color: '#9ca3af', marginTop: '1px' }}>Room {getExportRoom()?.room_number || 'N/A'}</div>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase', marginBottom: '2px' }}>Billing Date</div>
                <div style={{ fontWeight: 'bold', color: '#e5e7eb' }}>{selectedReceiptForExport.billing_date || 'N/A'}</div>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase', marginBottom: '2px' }}>Tenant</div>
                <div style={{ fontWeight: 'bold', color: '#e5e7eb' }}>
                  {getExportRoom()?.tenant_name || profile?.full_name || 'Tenant'} 
                  {getExportRoom()?.tenant_code ? ` (${getExportRoom()?.tenant_code})` : ''}
                </div>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontWeight: 'bold', fontSize: '9px', textTransform: 'uppercase', marginBottom: '2px' }}>Voucher Ref</div>
                <div style={{ fontWeight: 'bold', color: '#e5e7eb', fontFamily: 'monospace' }}>#{selectedReceiptForExport.id?.slice(0, 8) || 'N/A'}</div>
              </div>
            </div>

            {/* Charges Breakdown */}
            <div style={{ borderTop: '1px solid #1f2937', borderBottom: '1px solid #1f2937', padding: '16px 0', marginBottom: '24px' }}>
              <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '12px' }}>Breakdown of Charges</div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>Monthly Base Rent</span>
                <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>₹{Number(selectedReceiptForExport.base_rent || 0).toLocaleString('en-IN')}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>
                  Electricity 
                  <span style={{ fontSize: '10px', color: '#6b7280', marginLeft: '4px' }}>
                    ({getExportElectricityUnits()} units @ ₹{selectedReceiptForExport.electricity_rate}/unit)
                  </span>
                </span>
                <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>₹{getExportElectricityTotal().toLocaleString('en-IN')}</span>
              </div>

              {Number(selectedReceiptForExport.water_charges) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af' }}>Water Charges</span>
                  <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>₹{Number(selectedReceiptForExport.water_charges).toLocaleString('en-IN')}</span>
                </div>
              )}

              {Number(selectedReceiptForExport.trash_charges) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af' }}>Trash Charges</span>
                  <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>₹{Number(selectedReceiptForExport.trash_charges).toLocaleString('en-IN')}</span>
                </div>
              )}

              {Number(selectedReceiptForExport.previous_balance) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                  <span style={{ color: '#9ca3af' }}>Previous Balance</span>
                  <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>₹{Number(selectedReceiptForExport.previous_balance).toLocaleString('en-IN')}</span>
                </div>
              )}
            </div>

            {/* Grand Total */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '9px', fontWeight: 'bold', color: '#6b7280', textTransform: 'uppercase' }}>Total Amount Due</div>
                <div style={{ fontSize: '24px', fontWeight: '900', color: '#10b981', marginTop: '2px' }}>
                  ₹{Number(selectedReceiptForExport.total_bill || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div style={{ fontSize: '10px', color: '#4b5563', fontStyle: 'italic', textAlign: 'right' }}>
                Thank you for renting!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-app-bg border border-app-accent-border rounded-xl shadow-2xl transition-all select-none animate-in fade-in slide-in-from-bottom-2"
          style={{ borderLeft: `4px solid ${toast.type === 'error' ? 'var(--danger-color, #ef4444)' : 'var(--accent-color, #10b981)'}` }}
        >
          <div className={`w-2 h-2 rounded-full animate-ping shrink-0 ${toast.type === 'error' ? 'bg-app-danger' : 'bg-app-accent'}`} />
          <p className="text-xs text-app-text-primary font-medium leading-relaxed">{toast.message}</p>
        </div>
      )}
    </div>
  );
};

export default TenantDashboard;