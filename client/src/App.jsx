import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider, useToast } from "./context/ToastContext";
import { ordersApi, storesApi, getApiError } from "./services/api";
import { AdminLayout } from "./components/layout/AdminLayout";
import { OrderDetailDrawer } from "./components/orders/OrderDetailDrawer";
import { CreateOrderModal } from "./components/orders/CreateOrderModal";
import { ConfirmDialog } from "./components/ui/ConfirmDialog";
import LoginPage from "./pages/LoginPage";
import OverviewPage from "./pages/admin/OverviewPage";
import OrdersPage from "./pages/admin/OrdersPage";
import LiveMapPage from "./pages/admin/LiveMapPage";
import RidersPage from "./pages/admin/RidersPage";
import StoresPage from "./pages/admin/StoresPage";
import RiderDashboardPage from "./pages/rider/RiderDashboardPage";

function FullPageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f8fb] gap-3">
      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1e3a8a] to-teal-600 flex items-center justify-center shadow-lg">
        <Loader2 className="w-5 h-5 text-white animate-spin" />
      </div>
      <p className="text-xs font-medium text-slate-500">Loading BeRAM Console…</p>
    </div>
  );
}

function RequireRole({ role }) {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== role) {
    return <Navigate to={user?.role === "admin" ? "/admin" : "/rider"} replace />;
  }
  return <Outlet />;
}

function HomeRedirect() {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === "admin" ? "/admin" : "/rider"} replace />;
}

function AdminShell() {
  const toast = useToast();
  const [refreshKey, setRefreshKey] = useState(0);
  const [stores, setStores] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);

  const bumpRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    storesApi
      .list()
      .then((res) => setStores(res.data.data || []))
      .catch(() => {});
  }, [createOpen, refreshKey]);

  const handleOpenOrder = useCallback(async (order) => {
    setSelectedOrder(order);
    try {
      const res = await ordersApi.getOne(order._id);
      setSelectedOrder(res.data.data);
    } catch {
      // Keep preview data if refresh fails
    }
  }, []);

  const handleCreateOrder = async (payload) => {
    setCreating(true);
    try {
      const res = await ordersApi.create(payload);
      toast.success(`Order ${res.data.data.orderNumber} created!`);
      bumpRefresh();
      return true;
    } catch (err) {
      toast.error(getApiError(err, "Failed to create order"));
      return false;
    } finally {
      setCreating(false);
    }
  };

  const handleAcceptOrder = async (order) => {
    setDrawerLoading("accept");
    try {
      const res = await ordersApi.accept(order._id);
      toast.success(res.data.message || "Order accepted and rider assigned");
      setSelectedOrder(res.data.data);
      bumpRefresh();
    } catch (err) {
      toast.error(getApiError(err, "Could not accept order"));
    } finally {
      setDrawerLoading(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!confirmCancel) return;
    setDrawerLoading("cancel");
    try {
      const res = await ordersApi.cancel(confirmCancel._id);
      toast.success(`${confirmCancel.orderNumber || "Order"} cancelled`);
      setSelectedOrder(res.data.data);
      setConfirmCancel(null);
      bumpRefresh();
    } catch (err) {
      toast.error(getApiError(err, "Could not cancel order"));
    } finally {
      setDrawerLoading(null);
    }
  };

  return (
    <AdminLayout onNewOrder={() => setCreateOpen(true)}>
      <Routes>
        <Route
          index
          element={<OverviewPage refreshKey={refreshKey} onSelectOrder={handleOpenOrder} />}
        />
        <Route
          path="orders"
          element={
            <OrdersPage
              refreshKey={refreshKey}
              onSelectOrder={handleOpenOrder}
              onOrdersChanged={bumpRefresh}
            />
          }
        />
        <Route
          path="map"
          element={<LiveMapPage refreshKey={refreshKey} onSelectOrder={handleOpenOrder} />}
        />
        <Route path="riders" element={<RidersPage onSelectOrder={handleOpenOrder} />} />
        <Route path="stores" element={<StoresPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>

      <OrderDetailDrawer
        order={selectedOrder}
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        role="admin"
        onAccept={handleAcceptOrder}
        onCancel={(order) => setConfirmCancel(order)}
        actionLoading={drawerLoading}
      />

      <CreateOrderModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        stores={stores}
        onSubmit={handleCreateOrder}
        loading={creating}
      />

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        onConfirm={handleConfirmCancel}
        loading={drawerLoading === "cancel"}
        title={`Cancel ${confirmCancel?.orderNumber || "order"}?`}
        message={
          confirmCancel?.rider
            ? `This will cancel the order for ${confirmCancel.customerName}, stop delivery simulation, and release ${confirmCancel.rider.name}'s slot.`
            : `This will permanently cancel the order for ${confirmCancel?.customerName}.`
        }
        confirmLabel="Cancel Order"
      />
    </AdminLayout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeRedirect />} />

            <Route element={<RequireRole role="admin" />}>
              <Route path="/admin/*" element={<AdminShell />} />
            </Route>

            <Route element={<RequireRole role="rider" />}>
              <Route path="/rider" element={<RiderDashboardPage />} />
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
