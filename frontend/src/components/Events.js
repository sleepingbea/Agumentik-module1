import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../App';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Events = () => {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category_id: '',
    venue_id: '',
    date: '',
    time: '',
    ticket_price: '',
    capacity: ''
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { token } = useAuth();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [eventsRes, categoriesRes, venuesRes] = await Promise.all([
        axios.get(`${API}/events`),
        axios.get(`${API}/categories`),
        axios.get(`${API}/venues`)
      ]);
      
      setEvents(eventsRes.data);
      setCategories(categoriesRes.data);
      setVenues(venuesRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      setError('Failed to load data');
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
        ticket_price: parseFloat(formData.ticket_price),
        capacity: parseInt(formData.capacity),
        date: new Date(formData.date + 'T' + formData.time).toISOString()
      };

      let eventId;
      if (editingEvent) {
        await axios.put(`${API}/events/${editingEvent.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        eventId = editingEvent.id;
        setSuccess('Event updated successfully');
      } else {
        const response = await axios.post(`${API}/events`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        eventId = response.data.id;
        setSuccess('Event created successfully');
      }

      // Upload poster if selected
      if (selectedFile) {
        const formDataFile = new FormData();
        formDataFile.append('file', selectedFile);
        
        await axios.post(`${API}/events/${eventId}/upload-poster`, formDataFile, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        });
      }
      
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving event:', error);
      setError(error.response?.data?.detail || 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (event) => {
    setEditingEvent(event);
    const eventDate = new Date(event.date);
    setFormData({
      title: event.title,
      description: event.description,
      category_id: event.category_id,
      venue_id: event.venue_id,
      date: eventDate.toISOString().split('T')[0],
      time: event.time,
      ticket_price: event.ticket_price.toString(),
      capacity: event.capacity.toString()
    });
    setSelectedFile(null);
    setShowModal(true);
  };

  const handleDelete = async (eventId) => {
    if (!window.confirm('Are you sure you want to delete this event?')) {
      return;
    }

    try {
      await axios.delete(`${API}/events/${eventId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuccess('Event deleted successfully');
      fetchData();
    } catch (error) {
      console.error('Error deleting event:', error);
      setError(error.response?.data?.detail || 'Failed to delete event');
    }
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    resetForm();
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category_id: '',
      venue_id: '',
      date: '',
      time: '',
      ticket_price: '',
      capacity: ''
    });
    setSelectedFile(null);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingEvent(null);
    resetForm();
    setError('');
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="ml-2">Loading events...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Events</h1>
          <p className="text-gray-600 mt-2">Manage your events</p>
        </div>
        <button
          onClick={openCreateModal}
          className="btn-primary w-full sm:w-auto"
        >
          Add New Event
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

      {/* Events Grid/Table */}
      <div className="card">
        {events.length > 0 ? (
          <div className="space-y-4">
            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Category</th>
                    <th>Venue</th>
                    <th>Date & Time</th>
                    <th>Price</th>
                    <th>Tickets</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <div className="flex items-center">
                          {event.poster_url && (
                            <img
                              src={`${BACKEND_URL}${event.poster_url}`}
                              alt={event.title}
                              className="w-12 h-12 rounded-lg object-cover mr-3"
                            />
                          )}
                          <div>
                            <div className="font-medium text-gray-900">{event.title}</div>
                            <div className="text-sm text-gray-600">
                              {event.description.substring(0, 50)}...
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {event.category_name}
                        </span>
                      </td>
                      <td>
                        <div>
                          <div className="font-medium text-gray-900">{event.venue_name}</div>
                          <div className="text-sm text-gray-600">{event.venue_address}</div>
                        </div>
                      </td>
                      <td>
                        <div>
                          <div className="font-medium text-gray-900">{formatDate(event.date)}</div>
                          <div className="text-sm text-gray-600">{event.time}</div>
                        </div>
                      </td>
                      <td className="font-medium text-gray-900">${event.ticket_price}</td>
                      <td>
                        <div>
                          <div className="font-medium text-gray-900">
                            {event.tickets_available} available
                          </div>
                          <div className="text-sm text-gray-600">
                            {event.tickets_sold} sold / {event.capacity} total
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(event)}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(event.id)}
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

            {/* Mobile Card View */}
            <div className="lg:hidden space-y-4">
              {events.map((event) => (
                <div key={event.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    {event.poster_url && (
                      <img
                        src={`${BACKEND_URL}${event.poster_url}`}
                        alt={event.title}
                        className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-medium text-gray-900 truncate">
                        {event.title}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {event.description.substring(0, 100)}...
                      </p>
                      
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center text-sm">
                          <span className="text-gray-500 w-20">Category:</span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                            {event.category_name}
                          </span>
                        </div>
                        
                        <div className="flex items-center text-sm">
                          <span className="text-gray-500 w-20">Venue:</span>
                          <span className="text-gray-900">{event.venue_name}</span>
                        </div>
                        
                        <div className="flex items-center text-sm">
                          <span className="text-gray-500 w-20">Date:</span>
                          <span className="text-gray-900">{formatDate(event.date)} at {event.time}</span>
                        </div>
                        
                        <div className="flex items-center text-sm">
                          <span className="text-gray-500 w-20">Price:</span>
                          <span className="text-gray-900 font-medium">${event.ticket_price}</span>
                        </div>
                        
                        <div className="flex items-center text-sm">
                          <span className="text-gray-500 w-20">Tickets:</span>
                          <span className="text-gray-900">
                            {event.tickets_available} available, {event.tickets_sold} sold
                          </span>
                        </div>
                      </div>
                      
                      <div className="mt-4 flex space-x-2">
                        <button
                          onClick={() => handleEdit(event)}
                          className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(event.id)}
                          className="text-red-600 hover:text-red-800 font-medium text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p>No events found</p>
            <p className="text-sm">Create your first event to get started</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  {editingEvent ? 'Edit Event' : 'Create New Event'}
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="form-label">Event Title</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g., Summer Music Festival"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="form-label">Description</label>
                    <textarea
                      required
                      className="form-textarea"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe your event..."
                    />
                  </div>

                  <div>
                    <label className="form-label">Category</label>
                    <select
                      required
                      className="form-input"
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    >
                      <option value="">Select Category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Venue</label>
                    <select
                      required
                      className="form-input"
                      value={formData.venue_id}
                      onChange={(e) => setFormData({ ...formData, venue_id: e.target.value })}
                    >
                      <option value="">Select Venue</option>
                      {venues.map((venue) => (
                        <option key={venue.id} value={venue.id}>
                          {venue.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      required
                      className="form-input"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="form-label">Time</label>
                    <input
                      type="time"
                      required
                      className="form-input"
                      value={formData.time}
                      onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="form-label">Ticket Price ($)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      className="form-input"
                      value={formData.ticket_price}
                      onChange={(e) => setFormData({ ...formData, ticket_price: e.target.value })}
                      placeholder="0.00"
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
                      placeholder="Maximum attendees"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="form-label">Event Poster (Optional)</label>
                    <input
                      type="file"
                      accept="image/*"
                      className="form-input"
                      onChange={(e) => setSelectedFile(e.target.files[0])}
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Upload an image for your event poster
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3 pt-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary flex-1"
                  >
                    {submitting ? (
                      <span className="flex items-center justify-center">
                        <div className="spinner mr-2"></div>
                        {editingEvent ? 'Updating...' : 'Creating...'}
                      </span>
                    ) : (
                      editingEvent ? 'Update Event' : 'Create Event'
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

export default Events;