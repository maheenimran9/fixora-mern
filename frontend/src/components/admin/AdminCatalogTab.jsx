import React, { useState, useEffect, useCallback } from 'react';
import { Layers, Plus, Pencil, Trash2, Upload, X, Wrench } from 'lucide-react';
import { adminService } from '../../services/adminService';

export const AdminCatalogTab = ({ onDataChanged, initialSubTab = 'services' }) => {
  const [subTab, setSubTab] = useState(initialSubTab); // 'services' | 'categories'

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState('');
  const [filterCatId, setFilterCatId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', description: '', isActive: true });

  // Service modal state
  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [editingSrv, setEditingSrv] = useState(null);
  const [srvForm, setSrvForm] = useState({
    title: '',
    categoryId: '',
    price: '2000',
    duration: '1–2 hrs',
    description: '',
    isActive: true
  });
  const [srvImageFile, setSrvImageFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const [cats, srvs] = await Promise.all([
        adminService.listCategories(),
        adminService.listServices({ categoryId: filterCatId, search: search.trim() })
      ]);
      setCategories(cats);
      setServices(srvs);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load service catalog.' });
    } finally {
      setIsLoading(false);
    }
  }, [filterCatId, search]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openCreateCat = () => {
    setEditingCat(null);
    setCatForm({ name: '', description: '', isActive: true });
    setCatModalOpen(true);
  };

  const openEditCat = (cat) => {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || '',
      isActive: cat.isActive !== false
    });
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      if (editingCat) {
        const res = await adminService.updateCategory(editingCat.id, catForm);
        setFeedback({ type: 'success', text: res.message || 'Category updated.' });
      } else {
        const res = await adminService.createCategory(catForm);
        setFeedback({ type: 'success', text: res.message || 'Category created.' });
      }
      setCatModalOpen(false);
      await loadCatalog();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not save category.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    setFeedback({ type: '', text: '' });
    try {
      await adminService.deleteCategory(cat.id);
      setFeedback({ type: 'success', text: `Category "${cat.name}" deleted.` });
      await loadCatalog();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Cannot delete category.' });
    }
  };

  const openCreateSrv = () => {
    setEditingSrv(null);
    setSrvImageFile(null);
    setSrvForm({
      title: '',
      categoryId: categories[0]?.id || '',
      price: '2000',
      duration: '1–2 hrs',
      description: '',
      isActive: true
    });
    setSrvModalOpen(true);
  };

  const openEditSrv = (srv) => {
    setEditingSrv(srv);
    setSrvImageFile(null);
    setSrvForm({
      title: srv.title,
      categoryId: srv.categoryId || categories[0]?.id || '',
      price: String(srv.price ?? 0),
      duration: srv.duration || '1–2 hrs',
      description: srv.description || '',
      isActive: srv.isActive !== false
    });
    setSrvModalOpen(true);
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      let payload;
      if (srvImageFile) {
        const fd = new FormData();
        fd.append('title', srvForm.title.trim());
        fd.append('categoryId', srvForm.categoryId);
        fd.append('price', srvForm.price);
        fd.append('duration', srvForm.duration.trim());
        fd.append('description', srvForm.description.trim());
        fd.append('isActive', String(srvForm.isActive));
        fd.append('image', srvImageFile);
        payload = fd;
      } else {
        payload = {
          title: srvForm.title.trim(),
          categoryId: srvForm.categoryId,
          price: Number(srvForm.price),
          duration: srvForm.duration.trim(),
          description: srvForm.description.trim(),
          isActive: srvForm.isActive
        };
      }

      if (editingSrv) {
        const res = await adminService.updateService(editingSrv.id, payload);
        setFeedback({ type: 'success', text: res.message || 'Service updated.' });
      } else {
        const res = await adminService.createService(payload);
        setFeedback({ type: 'success', text: res.message || 'Service created.' });
      }
      setSrvModalOpen(false);
      await loadCatalog();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not save service.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleServiceActive = async (srv) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.updateService(srv.id, {
        isActive: !(srv.isActive !== false)
      });
      setFeedback({ type: 'success', text: res.message });
      await loadCatalog();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not update service state.' });
    }
  };

  const handleDeleteService = async (srv) => {
    setFeedback({ type: '', text: '' });
    try {
      await adminService.deleteService(srv.id);
      setFeedback({ type: 'success', text: `Service "${srv.title}" deleted.` });
      await loadCatalog();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Cannot delete service.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span>Service &amp; Category Catalog</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Active services appear immediately in the Customer Booking Modal and Marketplace grid.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 bg-stone-100 rounded-lg border border-stone-200/80">
              <button
                type="button"
                onClick={() => setSubTab('services')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  subTab === 'services'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Services ({services.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('categories')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  subTab === 'categories'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Categories ({categories.length})
              </button>
            </div>

            {subTab === 'services' ? (
              <button
                type="button"
                id="btn-admin-add-service"
                onClick={openCreateSrv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Service</span>
              </button>
            ) : (
              <button
                type="button"
                id="btn-admin-add-category"
                onClick={openCreateCat}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Category</span>
              </button>
            )}
          </div>
        </div>

        {feedback.text && (
          <div
            role="status"
            className={`mb-4 p-3 rounded-lg border text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {subTab === 'services' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
              <div className="sm:col-span-7">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter services by title or description..."
                  className="w-full px-3.5 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
                />
              </div>
              <div className="sm:col-span-5">
                <select
                  value={filterCatId}
                  onChange={(e) => setFilterCatId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isLoading ? (
              <div className="py-10 text-center text-xs text-stone-500">Loading services...</div>
            ) : services.length === 0 ? (
              <div className="py-10 text-center rounded-lg bg-[#faf9f6] border border-stone-200 text-xs text-stone-500">
                No services found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                      <th className="py-2.5 pr-3">Service</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Starting Rate</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3">Visibility</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {services.map((srv) => (
                      <tr key={srv.id} className="hover:bg-stone-50/70">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            {srv.imageUrl ? (
                              <img
                                src={srv.imageUrl}
                                alt={srv.title}
                                className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-500 shrink-0">
                                <Wrench className="w-4 h-4" aria-hidden="true" />
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-stone-900">{srv.title}</div>
                              <div className="text-[11px] text-stone-500 line-clamp-1 max-w-xs">
                                {srv.description}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-stone-700 font-medium">
                          {srv.categoryName}
                        </td>
                        <td className="py-3 px-3 font-bold text-stone-900 tabular-nums">
                          PKR {Number(srv.price || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-stone-600 tabular-nums">{srv.duration}</td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleServiceActive(srv)}
                            className={`font-bold cursor-pointer ${
                              srv.isActive !== false ? 'text-emerald-800' : 'text-stone-400'
                            }`}
                          >
                            {srv.isActive !== false ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditSrv(srv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteService(srv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-white hover:bg-rose-50 font-semibold text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                  <th className="py-2.5 pr-3">Category Name</th>
                  <th className="py-2.5 px-3">Services Linked</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-stone-900">{cat.name}</div>
                      <div className="text-[11px] text-stone-500">{cat.description}</div>
                    </td>
                    <td className="py-3 px-3 font-bold text-stone-800 tabular-nums">
                      {cat.serviceCount || 0}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-bold ${
                          cat.isActive !== false ? 'text-emerald-800' : 'text-stone-400'
                        }`}
                      >
                        {cat.isActive !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditCat(cat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-white hover:bg-rose-50 font-semibold text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/55">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white rounded-xl max-w-md w-full p-6 border border-stone-200 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                {editingCat ? 'Edit Service Category' : 'Create Service Category'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Category Name</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 focus:outline-hidden focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 focus:outline-hidden focus:border-stone-900"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={catForm.isActive}
                onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
              />
              <span>Active &amp; visible to customers</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-stone-300 font-semibold text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Service Modal */}
      {srvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/55">
          <form
            onSubmit={handleSaveService}
            className="bg-white rounded-xl max-w-lg w-full p-6 border border-stone-200 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                {editingSrv ? 'Edit Service' : 'Create New Service'}
              </h3>
              <button
                type="button"
                onClick={() => setSrvModalOpen(false)}
                className="p-1 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Service Title</label>
                <input
                  type="text"
                  required
                  value={srvForm.title}
                  onChange={(e) => setSrvForm({ ...srvForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 focus:outline-hidden focus:border-stone-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Category</label>
                <select
                  required
                  value={srvForm.categoryId}
                  onChange={(e) => setSrvForm({ ...srvForm, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Starting Price (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={srvForm.price}
                  onChange={(e) => setSrvForm({ ...srvForm, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 tabular-nums focus:outline-hidden focus:border-stone-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Estimated Duration</label>
                <input
                  type="text"
                  value={srvForm.duration}
                  onChange={(e) => setSrvForm({ ...srvForm, duration: e.target.value })}
                  placeholder="1–2 hrs"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 focus:outline-hidden focus:border-stone-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={srvForm.description}
                onChange={(e) => setSrvForm({ ...srvForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-stone-900 focus:outline-hidden focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Service Image Upload (Optional JPG/PNG/WebP up to 3 MB)
              </label>
              <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-dashed border-stone-300 bg-[#faf9f6] cursor-pointer">
                <span className="inline-flex items-center gap-2 text-stone-700">
                  <Upload className="w-4 h-4 text-emerald-800" aria-hidden="true" />
                  <span>{srvImageFile ? srvImageFile.name : 'Upload service cover image...'}</span>
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setSrvImageFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={srvForm.isActive}
                onChange={(e) => setSrvForm({ ...srvForm, isActive: e.target.checked })}
              />
              <span>Active &amp; bookable by customers</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSrvModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-stone-300 font-semibold text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Service'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
