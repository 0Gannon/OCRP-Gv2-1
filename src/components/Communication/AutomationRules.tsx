import React, { useState } from 'react';
import { 
  MessageSquare, 
  Clock, 
  Send, 
  Smartphone, 
  Mail, 
  Sparkles, 
  CheckCircle2, 
  Edit3, 
  ShieldAlert, 
  Play, 
  Save, 
  Eye, 
  ChevronRight,
  Bot
} from 'lucide-react';
import { AutomatedMessageRule, BookingReservation } from '../../types';

interface AutomationRulesProps {
  messageRules: AutomatedMessageRule[];
  onUpdateRule: (updatedRule: AutomatedMessageRule) => void;
  sampleReservation: BookingReservation;
}

export const AutomationRules: React.FC<AutomationRulesProps> = ({
  messageRules,
  onUpdateRule,
  sampleReservation
}) => {
  const [selectedRuleId, setSelectedRuleId] = useState<string>(messageRules[0]?.id || '');
  const [previewDevice, setPreviewDevice] = useState<'sms' | 'email'>('sms');
  const [testSent, setTestSent] = useState(false);

  // Active editable rule
  const activeRule = messageRules.find(r => r.id === selectedRuleId) || messageRules[0];
  const [editedSubject, setEditedSubject] = useState(activeRule?.subject || '');
  const [editedBody, setEditedBody] = useState(activeRule?.bodyTemplate || '');

  const handleSelectRule = (rule: AutomatedMessageRule) => {
    setSelectedRuleId(rule.id);
    setEditedSubject(rule.subject);
    setEditedBody(rule.bodyTemplate);
  };

  const handleToggleRule = (rule: AutomatedMessageRule) => {
    onUpdateRule({ ...rule, isEnabled: !rule.isEnabled });
  };

  const handleSaveRule = () => {
    if (!activeRule) return;
    onUpdateRule({
      ...activeRule,
      subject: editedSubject,
      bodyTemplate: editedBody
    });
    alert('Communication template saved and synchronized across guest workflows.');
  };

  // Replace placeholders with real sample reservation values
  const renderPreviewContent = (template: string) => {
    return template
      .replace(/\{guest_name\}/g, sampleReservation.guestName)
      .replace(/\{property_name\}/g, sampleReservation.propertyName)
      .replace(/\{property_address\}/g, sampleReservation.propertyAddress)
      .replace(/\{door_code\}/g, sampleReservation.doorCode)
      .replace(/\{wifi_network\}/g, sampleReservation.wifiNetwork)
      .replace(/\{wifi_password\}/g, sampleReservation.wifiPassword)
      .replace(/\{checkin_date\}/g, sampleReservation.checkInDate)
      .replace(/\{checkout_date\}/g, sampleReservation.checkOutDate)
      .replace(/\{total_amount\}/g, sampleReservation.totalAmount.toFixed(2))
      .replace(/\{reservation_id\}/g, sampleReservation.id)
      .replace(/\{parking_instructions\}/g, sampleReservation.parkingPassCode);
  };

  const handleSendTestMessage = () => {
    setTestSent(true);
    setTimeout(() => setTestSent(false), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
              Operations Automation
            </span>
            <span className="text-xs text-slate-400">• Zero-Touch Guest Journey</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-['Outfit'] mt-1">
            Automated Guest Communication Engine
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Deliver digital door codes, Ocean City parking passes, departure checklists, and 5-star review flows with pinpoint trigger timing.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center space-x-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>6 Workflows Live & Active</span>
          </span>
        </div>
      </div>

      {/* Main Grid: Rules Sequence List & Live Device Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Rules Timeline */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-sm text-slate-900 font-['Outfit'] uppercase tracking-wider mb-4 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <span>Guest Lifecycle Sequences</span>
            </h3>

            <div className="space-y-3">
              {messageRules.map((rule, idx) => {
                const isSelected = rule.id === selectedRuleId;
                return (
                  <div
                    key={rule.id}
                    onClick={() => handleSelectRule(rule)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/50 shadow-sm ring-1 ring-teal-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <div className="w-7 h-7 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {idx + 1}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900">{rule.title}</h4>
                          <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                            {rule.deliveryMethod}
                          </span>
                        </div>
                        <p className="text-[11px] text-teal-700 font-medium mt-0.5">{rule.triggerLabel}</p>
                        <p className="text-xs text-slate-500 line-clamp-1 mt-1 font-mono">
                          {rule.bodyTemplate}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end space-y-2 shrink-0">
                      <label 
                        onClick={(e) => e.stopPropagation()} 
                        className="relative inline-flex items-center cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={rule.isEnabled}
                          onChange={() => handleToggleRule(rule)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal-600"></div>
                      </label>
                      <span className="text-[10px] text-slate-400">{rule.sentCount} sent</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Template Editor Box */}
          {activeRule && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <Edit3 className="w-4 h-4 text-teal-600" />
                  <h3 className="font-bold text-sm text-slate-900 font-['Outfit']">
                    Edit Template: {activeRule.title}
                  </h3>
                </div>
                <button
                  onClick={handleSaveRule}
                  className="px-3.5 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Rule</span>
                </button>
              </div>

              {activeRule.deliveryMethod.includes('Email') && (
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Email Subject Line
                  </label>
                  <input
                    type="text"
                    value={editedSubject}
                    onChange={(e) => setEditedSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Message Content (SMS & Email Body)
                </label>
                <textarea
                  rows={4}
                  value={editedBody}
                  onChange={(e) => setEditedBody(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono leading-relaxed"
                />
              </div>

              {/* Dynamic Variables Chips */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Click to Insert Smart Variables
                </span>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    '{guest_name}',
                    '{property_name}',
                    '{door_code}',
                    '{wifi_network}',
                    '{wifi_password}',
                    '{parking_instructions}',
                    '{checkin_date}',
                    '{checkout_date}',
                    '{total_amount}'
                  ].map((variable) => (
                    <button
                      key={variable}
                      type="button"
                      onClick={() => setEditedBody(prev => prev + ' ' + variable)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-100 text-slate-700 hover:text-teal-900 border border-slate-200 font-mono transition cursor-pointer"
                    >
                      {variable}
                    </button>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Right Column: Live Mobile & Email Simulator */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Smartphone className="w-4 h-4 text-teal-400" />
                <h3 className="font-bold text-sm font-['Outfit'] text-white">
                  Live Guest Phone Preview
                </h3>
              </div>

              {/* Toggle SMS vs Email view */}
              <div className="flex bg-slate-800 p-1 rounded-lg text-xs">
                <button
                  onClick={() => setPreviewDevice('sms')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    previewDevice === 'sms' ? 'bg-teal-400 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  SMS
                </button>
                <button
                  onClick={() => setPreviewDevice('email')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    previewDevice === 'email' ? 'bg-teal-400 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Email
                </button>
              </div>
            </div>

            {/* Smartphone Simulator Chassis */}
            <div className="mt-4 mx-auto max-w-[340px] bg-slate-950 rounded-[36px] p-3.5 shadow-2xl border-4 border-slate-700">
              {/* Notch */}
              <div className="w-28 h-4 bg-slate-800 rounded-b-xl mx-auto mb-3 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-slate-900"></div>
              </div>

              {previewDevice === 'sms' ? (
                // SMS Screen
                <div className="bg-slate-900 rounded-2xl p-4 min-h-[380px] flex flex-col justify-between text-xs">
                  <div>
                    <div className="text-center pb-3 border-b border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-medium">Ocean City Host Dispatch</span>
                      <span className="text-xs font-bold text-white block mt-0.5">OC Rental Pro (410-289-PROS)</span>
                    </div>

                    <div className="mt-4 flex justify-start">
                      <div className="bg-teal-600/90 text-white p-3.5 rounded-2xl rounded-tl-xs max-w-[90%] shadow-md leading-relaxed whitespace-pre-line">
                        {renderPreviewContent(editedBody || activeRule.bodyTemplate)}
                        <span className="text-[9px] text-teal-200 block text-right mt-1.5">Delivered • Today</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center space-x-2 text-slate-400 text-[11px]">
                    <div className="flex-1 bg-slate-800 px-3 py-1.5 rounded-full text-slate-500">
                      iMessage to OC Rental Pro...
                    </div>
                    <div className="w-6 h-6 rounded-full bg-teal-500 flex items-center justify-center text-slate-950">
                      <Send className="w-3 h-3" />
                    </div>
                  </div>
                </div>
              ) : (
                // Email Screen
                <div className="bg-white rounded-2xl p-4 min-h-[380px] text-slate-900 text-xs flex flex-col justify-between">
                  <div>
                    <div className="border-b border-slate-200 pb-2 mb-2">
                      <p className="text-[10px] text-slate-400">From: reservations@ocrentalpro.com</p>
                      <p className="text-[10px] text-slate-400">To: {sampleReservation.guestEmail}</p>
                      <p className="font-bold text-xs text-slate-900 mt-1">
                        {renderPreviewContent(editedSubject || activeRule.subject)}
                      </p>
                    </div>

                    <div className="space-y-2 text-slate-700 leading-relaxed whitespace-pre-line text-[11px]">
                      {renderPreviewContent(editedBody || activeRule.bodyTemplate)}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-center text-[10px] text-slate-400">
                    OC Rental Pro • 128th St & Coastal Hwy • Ocean City, MD 21842
                  </div>
                </div>
              )}
            </div>

            {/* Test Trigger Button */}
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">Preview with actual reservation data</span>
              <button
                onClick={handleSendTestMessage}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-teal-300 font-bold text-xs rounded-xl border border-slate-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-teal-400" />
                <span>{testSent ? 'Simulated Message Delivered!' : 'Simulate Trigger'}</span>
              </button>
            </div>

          </div>

          {/* Noise Sensor Integration Card */}
          <div className="p-4 rounded-3xl bg-amber-50/90 border border-amber-200 text-xs text-amber-950 flex items-start space-x-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Minut & NoiseAware Sensor Monitoring</p>
              <p className="text-amber-900/80 mt-0.5 leading-relaxed">
                If decibels exceed 75dB between 10:00 PM and 8:00 AM, the system sends a gentle SMS prompt to the guest before any Ocean City noise fines or neighbor complaints occur.
              </p>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
