import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../App';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Venues = () => {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingVenue, setEditingVenue] = useState(null);
  const [formData, setFormData] = useState({ name: '', address: '', capacity: '' });
  const [submitting, setSubmitting] = useState(false);
  const { token } = useAuth();

  useEffect(() => {
    fetchVenues();
  }, []);

  const fetchVenues = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/venues`);
      setVenues(response.data);
    } catch (error) {
      console.error('Error fetching venues:', error);
      setError('Failed to load venues');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        ...formData,
        capacity: parseInt(formData.capacity)
      };

      if (editingVenue) {
        await axios.put(`${API}/venues/${editingVenue.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSuccess('Venue updated successfully');
      } else {
        await axios.post(`${API}/venues`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSuccess('Venue created successfully');
      }
      
      setShowModal(false);
      setFormData({ name: '', address: '', capacity: '' });
      setEditingVenue(null);
      fetchVenues();
    } catch (error) {
      console.error('Error saving venue:', error);
      setError(error.response?.data?.detail || 'Failed to save venue');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (venue) => {
    setEditingVenue(venue);
    setFormData({ 
      name: venue.name, 
      address: venue.address,
      capacity: venue.capacity.toString()
    });
    setShowModal(true);
  };

  const handleDelete = async (venueId) => {
    if (!window.confirm('Are you sure you want to delete this venue?')) {
      return;
    }

    try {
      await axios.delete(`${API}/venues/${venueId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuccess('Venue deleted successfully');
      fetchVenues();
    } catch (error) {
      console.error('Error deleting venue:', error);
      setError(error.response?.data?.detail || 'Failed to delete venue');
    }
  };

  const openCreateModal = () => {
    setEditingVenue(null);
    setFormData({ name: '', address: '', capacity: '' });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingVenue(null);
    setFormData({ name: '', address: '', capacity: '' });
    setError('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="ml-2">Loading venues...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Venues</h1>
          <p className="text-gray-600 mt-2">Manage event venues</p>
        </div>
        <button
          onClick={openCreateModal}
          className="btn-primary"
        >
          Add New Venue
        </button>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="alert alert-success">
          {success}
          <button
            onClick={() => setSuccess('')}
            className="ml-2 text-green-800 hover:text-green-900"
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          {error}
          <button
            onClick={() => setError('')}
            className="ml-2 text-red-800 hover:text-red-900"
          >
            ×
          </button>
        </div>
      )}

      {/* Venues Table */}
      <div className="card">
        {venues.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Address</th>
                  <th>Capacity</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {venues.map((venue) => (
                  <tr key={venue.id}>
                    <td>
                      <div className="font-medium text-gray-900">{venue.name}</div>
                    </td>
                    <td>
                      <div className="text-gray-600">{venue.address}</div>
                    </td>
                    <td>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {venue.capacity} people
                      </span>
                    </td>
                    <td>
                      <div className="text-gray-600">
                        {new Date(venue.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEdit(venue)}
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(venue.id)}
                          className="text-red-600 hover:text-red-800 font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <p>No venues found</p>
            <p className="text-sm">Create your first venue to get started</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  {editingVenue ? 'Edit Venue' : 'Create New Venue'}
                </h3>
                <button
                  onClick={closeModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="form-label">Venue Name</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Madison Square Garden"
                  />
                </div>

                <div>
                  <label className="form-label">Address</label>
                  <textarea
                    required
                    className="form-textarea"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Full address of the venue"
                  />
                </div>

                <div>
                  <label className="form-label">Capacity</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="form-input"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                    placeholder="Maximum number of people"
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary flex-1"
                  >
                    {submitting ? (
                      <span className="flex items-center justify-center">
                        <div className="spinner mr-2"></div>
                        {editingVenue ? 'Updating...' : 'Creating...'}
                      </span>
                    ) : (
                      editingVenue ? 'Update Venue' : 'Create Venue'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Venues;