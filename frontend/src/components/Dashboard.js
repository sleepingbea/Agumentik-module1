import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../App';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { token } = useAuth();

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      setError('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="ml-2">Loading dashboard...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-error">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome to the Event Management System</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="stat-card">
          <div className="stat-number text-blue-600">{stats?.total_events || 0}</div>
          <div className="stat-label">Total Events</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-number text-green-600">{stats?.total_tickets_available || 0}</div>
          <div className="stat-label">Total Tickets Available</div>
        </div>
        
        <div className="stat-card sm:col-span-2 lg:col-span-1">
          <div className="stat-number text-purple-600">{stats?.total_tickets_sold || 0}</div>
          <div className="stat-label">Total Tickets Sold</div>
        </div>
      </div>

      {/* Upcoming Events */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-xl font-semibold text-gray-900">Upcoming Events</h2>
        </div>
        
        {stats?.upcoming_events?.length > 0 ? (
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
                  </tr>
                </thead>
                <tbody>
                  {stats.upcoming_events.slice(0, 10).map((event) => (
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="lg:hidden space-y-4">
              {stats.upcoming_events.slice(0, 10).map((event) => (
                <div key={event.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                  <div className="flex items-start space-x-3">
                    {event.poster_url && (
                      <img
                        src={`${BACKEND_URL}${event.poster_url}`}
                        alt={event.title}
                        className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 truncate">{event.title}</h3>
                      <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                        {event.description.substring(0, 80)}...
                      </p>
                      
                      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-500">Category:</span>
                          <div className="mt-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                              {event.category_name}
                            </span>
                          </div>
                        </div>
                        
                        <div>
                          <span className="text-gray-500">Price:</span>
                          <div className="text-gray-900 font-medium">${event.ticket_price}</div>
                        </div>
                        
                        <div>
                          <span className="text-gray-500">Date:</span>
                          <div className="text-gray-900">{formatDate(event.date)}</div>
                        </div>
                        
                        <div>
                          <span className="text-gray-500">Available:</span>
                          <div className="text-gray-900">{event.tickets_available} tickets</div>
                        </div>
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
            <p>No upcoming events found</p>
            <p className="text-sm">Create your first event to get started</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;