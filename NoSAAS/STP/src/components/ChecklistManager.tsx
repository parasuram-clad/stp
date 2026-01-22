import { useState, useEffect } from 'react';
import { User } from '../App';
import { ChecklistTemplate, ChecklistItem } from '../utils/mockData';
import { checklistService } from '../services/checklistService';
import { Plus, Edit2, Trash2, Copy, ListChecks, X, ChevronLeft, ChevronRight } from 'lucide-react';

interface ChecklistManagerProps {
  currentUser: User;
}

export default function ChecklistManager({ currentUser }: ChecklistManagerProps) {
  const [checklists, setChecklists] = useState<ChecklistTemplate[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedChecklist, setSelectedChecklist] = useState<ChecklistTemplate | null>(null);
  const [viewChecklist, setViewChecklist] = useState<ChecklistTemplate | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  const fetchChecklists = async () => {
    setIsLoading(true);
    try {
      const data = await checklistService.getAllChecklists();
      setChecklists(data);
    } catch (error) {
      console.error('Failed to fetch checklists:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChecklists();
  }, []);

  const handleCreateChecklist = async (newChecklist: any) => {
    try {
      console.log('Creating checklist:', newChecklist);
      await checklistService.createChecklist(newChecklist);
      fetchChecklists();
      setShowCreateForm(false);
    } catch (error: any) {
      console.error('Failed to create checklist:', error);
      const errorMessage = error.response?.data?.message || 'Failed to create checklist. Please try again.';
      alert(errorMessage);
    }
  };

  const handleUpdateChecklist = async (updatedChecklist: ChecklistTemplate) => {
    try {
      await checklistService.updateChecklist(updatedChecklist.id, updatedChecklist);
      fetchChecklists();
      setSelectedChecklist(null);
    } catch (error) {
      console.error('Failed to update checklist:', error);
    }
  };

  const handleDeleteChecklist = async (id: string) => {
    if (confirm('Are you sure you want to delete this checklist template?')) {
      try {
        await checklistService.deleteChecklist(id);
        fetchChecklists();
      } catch (error) {
        console.error('Failed to delete checklist:', error);
      }
    }
  };

  const handleDuplicateChecklist = async (checklist: ChecklistTemplate) => {
    const duplicated = {
      name: `${checklist.name} (Copy)`,
      description: checklist.description,
      category: checklist.category,
      items: checklist.items,
      createdBy: currentUser.name
    };
    try {
      await checklistService.createChecklist(duplicated);
      fetchChecklists();
    } catch (error) {
      console.error('Failed to duplicate checklist:', error);
    }
  };

  const filteredChecklists = checklists.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Reset to page 1 when search term changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-gray-100">Checklist Templates</h2>
          <p className="text-gray-400 mt-1">Manage acceptance criteria templates</p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Template
        </button>
      </div>

      {/* Search */}
      <div className="mb-6 flex justify-between items-center">
        <input
          type="text"
          placeholder="Search templates..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full max-w-md text-white px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <div className="flex items-center text-sm text-gray-400">
          <span className="mr-2">Rows per page:</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="border border-gray-300 rounded px-2 py-1 text-black focus:ring-blue-500 focus:border-blue-500 bg-white"
          >
            <option value={9}>9</option>
            <option value={18}>18</option>
            <option value={27}>27</option>
            <option value={45}>45</option>
          </select>
        </div>
      </div>

      {/* Checklist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mx-auto mb-3"></div>
            <p className="text-gray-400">Loading templates...</p>
          </div>
        ) : (
          <>
            {(() => {
              const totalPages = Math.ceil(filteredChecklists.length / itemsPerPage);
              const startIndex = (currentPage - 1) * itemsPerPage;
              const endIndex = startIndex + itemsPerPage;
              const paginatedChecklists = filteredChecklists.slice(startIndex, endIndex);

              return (
                <>
                  {paginatedChecklists.map(checklist => (
                    <div
                      key={checklist.id}
                      className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => setViewChecklist(checklist)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <ListChecks className="w-5 h-5 text-blue-600" />
                            <h3 className="text-gray-900">{checklist.name}</h3>
                          </div>
                          <span className="text-xs px-2 py-1 rounded bg-purple-50 text-purple-600 border border-purple-200">
                            {checklist.category}
                          </span>
                        </div>
                      </div>

                      <p className="text-gray-600 text-sm mb-4">{checklist.description}</p>

                      <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                        <span>{checklist.items.length} items</span>
                        <span>By {checklist.createdBy}</span>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedChecklist(checklist)}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm"
                        >
                          <Edit2 className="w-4 h-4" />
                          Edit
                        </button>
                        <button
                          onClick={() => handleDuplicateChecklist(checklist)}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 transition-colors text-sm"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteChecklist(checklist.id)}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {filteredChecklists.length === 0 && (
                    <div className="col-span-full text-center py-12 bg-white rounded-lg border border-gray-200">
                      <ListChecks className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-600">No checklist templates found</p>
                      <button
                        onClick={() => setShowCreateForm(true)}
                        className="text-blue-600 hover:text-blue-700 mt-2"
                      >
                        Create your first template
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </>
        )}
      </div>

      {/* Pagination Controls */}
      {!isLoading && filteredChecklists.length > 0 && (() => {
        const totalPages = Math.ceil(filteredChecklists.length / itemsPerPage);
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, filteredChecklists.length);

        return totalPages > 1 ? (
          <div className="flex items-center justify-between mt-6 bg-white rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-600">
              Showing {startIndex + 1} to {endIndex} of {filteredChecklists.length} templates
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className={`px-3 py-2 rounded-lg border ${currentPage === 1
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
              >
                Previous
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-10 h-10 rounded-lg ${currentPage === page
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-700 hover:bg-gray-50 border border-gray-300'
                      }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className={`px-3 py-2 rounded-lg border ${currentPage === totalPages
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
              >
                Next
              </button>
            </div>
          </div>
        ) : null;
      })()}

      {/* Create/Edit Form Modal */}
      {(showCreateForm || selectedChecklist) && (
        <ChecklistForm
          checklist={selectedChecklist || undefined}
          onClose={() => {
            setShowCreateForm(false);
            setSelectedChecklist(null);
          }}
          onSave={selectedChecklist ? handleUpdateChecklist : handleCreateChecklist}
          currentUser={currentUser}
        />
      )}

      {/* Checklist Details Modal --> View Checklist Modal*/}
      {viewChecklist && (
        <ChecklistDetailsModal
          checklist={viewChecklist}
          onClose={() => setViewChecklist(null)}
          onEdit={(checklist) => {
            setViewChecklist(null);
            setSelectedChecklist(checklist);
          }}
        />
      )}
    </div>
  );
}

// Checklist Form Component
interface ChecklistFormProps {
  checklist?: ChecklistTemplate;
  onClose: () => void;
  onSave: (checklist: any) => void;
  currentUser: User;
}

function ChecklistForm({ checklist, onClose, onSave, currentUser }: ChecklistFormProps) {
  const [formData, setFormData] = useState({
    name: checklist?.name || '',
    description: checklist?.description || '',
    category: checklist?.category || 'General'
  });

  const [items, setItems] = useState<ChecklistItem[]>(
    checklist?.items || [
      { id: '1', text: '', completed: false, required: true }
    ]
  );

  const handleAddItem = () => {
    setItems([
      ...items,
      { id: Date.now().toString(), text: '', completed: false, required: true }
    ]);
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const handleItemChange = (id: string, field: keyof ChecklistItem, value: any) => {
    setItems(items.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Filter out empty items
    const validItems = items.filter(item => item.text.trim() !== '');

    if (validItems.length === 0) {
      alert('Please add at least one checklist item.');
      return;
    }

    const newChecklist = {
      id: checklist?.id, // Include ID if editing
      ...formData,
      items: validItems.map(item => ({
        text: item.text,
        isRequired: item.required
      })),
      createdBy: checklist?.createdBy || currentUser.name
    };

    console.log('Submitting checklist:', newChecklist);
    onSave(newChecklist);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="text-gray-900">
            {checklist ? 'Edit Checklist Template' : 'Create Checklist Template'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Name */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Template Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., Daily pH Monitoring"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="General">General</option>
              <option value="Water Quality">Water Quality</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Electrical">Electrical</option>
              <option value="Laboratory">Laboratory</option>
              <option value="Safety">Safety</option>
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Brief description of this checklist"
            />
          </div>

          {/* Checklist Items */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm text-gray-700">
                Checklist Items <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm"
              >
                <Plus className="w-4 h-4" />
                Add Item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, index) => (
                <div key={item.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-sm mt-2">{index + 1}.</span>
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) => handleItemChange(item.id, 'text', e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Checklist item description"
                  />

                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {checklist ? 'Update Template' : 'Create Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Checklist Details Modal Component
interface ChecklistDetailsModalProps {
  checklist: ChecklistTemplate;
  onClose: () => void;
  onEdit: (checklist: ChecklistTemplate) => void;
}

function ChecklistDetailsModal({ checklist, onClose, onEdit }: ChecklistDetailsModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <ListChecks className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-gray-900 text-xl font-semibold">{checklist.name}</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Created By
              </label>
              <p className="text-gray-900 font-medium">{checklist.createdBy}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Category
              </label>
              <p className="text-gray-900">{checklist.category}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Total Items
              </label>
              <p className="text-gray-900 font-medium">{checklist.items.length}</p>
            </div>
          </div>

          {/* Description */}
          {checklist.description && (
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-2">
                Description
              </label>
              <p className="text-gray-700">{checklist.description}</p>
            </div>
          )}

          {/* Checklist Items */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Checklist Items
            </label>
            <div className="space-y-2">
              {checklist.items.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200"
                >
                  <div className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-medium flex-shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900">{item.text}</p>
                    {item.required && (
                      <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                        Required
                      </span>
                    )}
                  </div>
                  <div className="flex-shrink-0">
                    {item.completed ? (
                      <div className="w-5 h-5 rounded bg-green-500 flex items-center justify-center">
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded border-2 border-gray-300"></div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
          <button
            onClick={() => onEdit(checklist)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            Edit Template
          </button>
        </div>
      </div>
    </div>
  );
}