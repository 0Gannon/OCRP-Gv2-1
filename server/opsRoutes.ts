import express, { Request, Response, NextFunction } from 'express';
import {
  loadOpsStore,
  saveOpsStore,
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  sanitizeAccount,
  renderTemplateString,
  SessionPayload,
  OpsTask,
  OpsNotification,
  ContractTemplate,
  CommunicationTemplate,
  ContactGroup,
  OpsStaffRole,
} from './opsStore';

interface AuthenticatedRequest extends Request {
  staffSession?: SessionPayload;
}

function requireStaffAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  req.staffSession = payload;
  next();
}

function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireStaffAuth(req, res, () => {
    if (req.staffSession?.role !== 'admin') {
      return res.status(403).json({ error: 'Property Manager / Administrator privileges required.' });
    }
    next();
  });
}

function safeStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function createOpsRouter() {
  const router = express.Router();

  // ==========================================================================
  // 1. STAFF AUTHENTICATION (Cleaners, Maintenance Techs & Property Manager)
  // ==========================================================================

  // Public directory of login-enabled staff emails/roles (no secrets, for login UX)
  router.get('/auth/directory', (_req, res) => {
    const store = loadOpsStore();
    res.json({
      accounts: store.staffAccounts.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        specialty: a.specialty,
        active: a.active,
        avatar: a.avatar,
        hasPassword: Boolean(a.passwordHash),
      })),
    });
  });

  // First-time password claim OR password login for cleaner, maintenance tech, or admin
  router.post('/auth/login', (req, res) => {
    const store = loadOpsStore();
    const email = safeStr(req.body?.email, 200).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const mode = req.body?.mode === 'setup' ? 'setup' : 'login';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const account = store.staffAccounts.find((a) => a.email.toLowerCase() === email);
    if (!account) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!account.active) {
      return res.status(403).json({ error: 'This staff account is currently inactive. Contact the Property Manager.' });
    }

    if (!account.passwordHash || !account.passwordSalt) {
      if (mode !== 'setup') {
        return res.status(409).json({
          code: 'PASSWORD_SETUP_REQUIRED',
          error: 'First-time login detected. Choose a password to activate your account.',
        });
      }
      const { salt, hash } = hashPassword(password);
      account.passwordSalt = salt;
      account.passwordHash = hash;
      saveOpsStore(store);
    } else {
      if (mode === 'setup') {
        return res.status(409).json({ error: 'This account already has a password set. Please sign in.' });
      }
      if (!verifyPassword(password, account.passwordSalt, account.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
    }

    const token = createSessionToken(account);
    return res.json({
      token,
      account: sanitizeAccount(account),
    });
  });

  router.get('/auth/me', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const account = store.staffAccounts.find((a) => a.id === req.staffSession?.userId);
    if (!account) return res.status(401).json({ error: 'Account not found.' });
    res.json({ account: sanitizeAccount(account) });
  });

  // ==========================================================================
  // 2. FULL OPERATIONS STATE (Admin / PM view vs Staff scoped view)
  // ==========================================================================

  router.get('/state', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const session = req.staffSession!;

    if (session.role === 'admin') {
      return res.json({
        staffAccounts: store.staffAccounts.map(sanitizeAccount),
        groups: store.groups,
        contracts: store.contracts,
        templates: store.templates,
        tasks: store.tasks,
        messages: store.messages,
        notifications: store.notifications,
        routingRules: store.routingRules,
      });
    }

    // Cleaner or Maintenance Tech gets strictly their own tasks, messages, notifications & templates
    const myTasks = store.tasks.filter((t) => t.assignedToId === session.userId);
    const myMessages = store.messages.filter((m) => m.threadStaffId === session.userId);
    const myNotifications = store.notifications.filter((n) => n.recipientId === session.userId);

    return res.json({
      staffAccounts: store.staffAccounts
        .filter((a) => a.id === session.userId || a.role === 'admin')
        .map(sanitizeAccount),
      groups: store.groups.filter((g) => g.memberIds.includes(session.userId)),
      contracts: [],
      templates: store.templates.filter((t) => t.audience === session.role),
      tasks: myTasks,
      messages: myMessages,
      notifications: myNotifications,
      routingRules: null,
    });
  });

  // Public summary of active contract/template names & recent non-sensitive dispatch count for initial UI hydration
  router.get('/public-config', (_req, res) => {
    const store = loadOpsStore();
    res.json({
      routingRules: {
        autoCreateCheckoutCleaningTask: store.routingRules.autoCreateCheckoutCleaningTask,
        checkoutCleaningMode: store.routingRules.checkoutCleaningMode,
        autoSendGuestConfirmationOnBooking: store.routingRules.autoSendGuestConfirmationOnBooking,
        autoSendOwnerNotificationOnBooking: store.routingRules.autoSendOwnerNotificationOnBooking,
      },
      guestRentalContract: store.contracts.find((c) => c.contractType === 'guest_rental') || null,
    });
  });

  // ==========================================================================
  // 3. BOOKING CONFIRMATION AUTOMATION HOOK
  //    - Sends separate Guest Confirmation & Owner Booking Notification templates
  //    - Auto-creates checkout cleaning task on checkoutDate
  //    - Sends PM assignment task (or auto-assigns if routing mode = auto_round_robin)
  // ==========================================================================

  router.post('/booking-confirmed', (req, res) => {
    const store = loadOpsStore();
    const b = req.body || {};

    const bookingId = safeStr(b.bookingId, 60);
    const propertyId = safeStr(b.propertyId, 60);
    const propertyName = safeStr(b.propertyName, 200);
    const propertyAddress = safeStr(b.propertyAddress, 250);
    const guestName = safeStr(b.guestName, 120);
    const guestEmail = safeStr(b.guestEmail, 200);
    const ownerName = safeStr(b.ownerName, 120) || 'Property Owner';
    const ownerEmail = safeStr(b.ownerEmail, 200) || 'owner@ocrentalpro.com';
    const checkInDate = safeStr(b.checkInDate, 20);
    const checkOutDate = safeStr(b.checkOutDate, 20);

    if (!bookingId || !propertyId || !propertyName || !checkOutDate || !guestName) {
      return res.status(400).json({ error: 'Missing required booking confirmation fields.' });
    }

    const nightsCount = Number(b.nightsCount) || 1;
    const guestsCount = Number(b.guestsCount) || 2;
    const subtotal = Number(b.subtotal) || 0;
    const totalAmount = Number(b.totalAmount) || 0;
    const ownerPayout = Math.round(subtotal * 0.85);
    const channel = safeStr(b.channel, 60) || 'Direct Website';
    const doorCode = safeStr(b.doorCode, 30) || '4821#';
    const parkingPass = safeStr(b.parkingPassCode, 40) || 'OC-PERMIT';

    const vars = {
      reservation_id: bookingId,
      booking_id: bookingId,
      property_name: propertyName,
      property_address: propertyAddress || 'Ocean City, MD',
      guest_name: guestName,
      guest_email: guestEmail,
      owner_name: ownerName,
      owner_email: ownerEmail,
      checkin_date: checkInDate,
      checkout_date: checkOutDate,
      scheduled_date: checkOutDate,
      scheduled_time: '10:00 AM',
      nights_count: nightsCount,
      guests_count: guestsCount,
      subtotal: subtotal.toFixed(2),
      total_amount: totalAmount.toFixed(2),
      owner_payout: ownerPayout.toFixed(2),
      channel,
      door_code: doorCode,
      parking_pass: parkingPass,
    };

    const nowIso = new Date().toISOString();
    const createdNotifications: OpsNotification[] = [];
    const createdTasks: OpsTask[] = [];

    // 1. Dispatch Guest Booking Confirmation (using guest_booking_confirmation template)
    if (store.routingRules.autoSendGuestConfirmationOnBooking) {
      const guestTpl = store.templates.find(
        (t) => t.eventType === 'guest_booking_confirmation' && t.isActive
      );
      if (guestTpl) {
        const guestNotif: OpsNotification = {
          id: `notif-guest-${Date.now()}-1`,
          recipientId: guestEmail || 'guest',
          recipientName: guestName,
          recipientRole: 'guest',
          channel: guestTpl.channel,
          templateId: guestTpl.id,
          eventType: 'guest_booking_confirmation',
          subject: renderTemplateString(guestTpl.subject, vars),
          body: renderTemplateString(guestTpl.body, vars),
          relatedBookingId: bookingId,
          read: false,
          createdAt: nowIso,
        };
        store.notifications.unshift(guestNotif);
        createdNotifications.push(guestNotif);
      }
    }

    // 2. Dispatch Owner Booking Notification (distinct template from guest confirmation!)
    if (store.routingRules.autoSendOwnerNotificationOnBooking) {
      const ownerTpl = store.templates.find(
        (t) => t.eventType === 'owner_booking_notification' && t.isActive
      );
      if (ownerTpl) {
        const ownerNotif: OpsNotification = {
          id: `notif-owner-${Date.now()}-2`,
          recipientId: ownerEmail,
          recipientName: ownerName,
          recipientRole: 'owner',
          channel: ownerTpl.channel,
          templateId: ownerTpl.id,
          eventType: 'owner_booking_notification',
          subject: renderTemplateString(ownerTpl.subject, vars),
          body: renderTemplateString(ownerTpl.body, vars),
          relatedBookingId: bookingId,
          read: false,
          createdAt: nowIso,
        };
        store.notifications.unshift(ownerNotif);
        createdNotifications.push(ownerNotif);
      }
    }

    // 3. Auto-create Checkout Cleaning Task on checkOutDate
    if (store.routingRules.autoCreateCheckoutCleaningTask) {
      const cleanerGroup = store.groups.find((g) => g.id === store.routingRules.defaultCleanerGroupId);
      const activeCleaners = store.staffAccounts.filter(
        (a) =>
          a.active &&
          a.role === 'cleaner' &&
          (!cleanerGroup || cleanerGroup.memberIds.includes(a.id))
      );

      const autoAssignCleaner =
        store.routingRules.checkoutCleaningMode === 'auto_round_robin' && activeCleaners.length > 0
          ? activeCleaners[store.routingRules.roundRobinCleanerIndex % activeCleaners.length]
          : null;

      if (autoAssignCleaner) {
        store.routingRules.roundRobinCleanerIndex =
          (store.routingRules.roundRobinCleanerIndex + 1) % activeCleaners.length;
      }

      const cleaningTaskId = `task-clean-${Date.now()}`;
      const cleaningTask: OpsTask = {
        id: cleaningTaskId,
        type: 'cleaning',
        status: autoAssignCleaner ? 'assigned' : 'unassigned',
        priority: 'high',
        title: `Checkout Turnover Cleaning — ${propertyName}`,
        description: `Automated checkout turnover for Booking ${bookingId} (${guestName}, ${guestsCount} guests). Standard 10:00 AM departure sanitation & linen staging.`,
        propertyId,
        propertyName,
        propertyAddress: propertyAddress || 'Ocean City, MD',
        bookingId,
        categoryTag: 'Checkout Turnover',
        scheduledDate: checkOutDate,
        scheduledTime: '10:00 AM',
        assignedToId: autoAssignCleaner?.id,
        assignedToName: autoAssignCleaner?.name,
        assignedToEmail: autoAssignCleaner?.email,
        assignedGroupId: store.routingRules.defaultCleanerGroupId,
        createdBy: 'Automated Booking Trigger',
        createdAt: nowIso.split('T')[0],
        updatedAt: nowIso.split('T')[0],
      };

      store.tasks.unshift(cleaningTask);
      createdTasks.push(cleaningTask);

      if (autoAssignCleaner) {
        const cleanTpl = store.templates.find(
          (t) => t.eventType === 'cleaning_assignment' && t.isActive
        );
        const cleanNotif: OpsNotification = {
          id: `notif-clean-${Date.now()}-3`,
          recipientId: autoAssignCleaner.id,
          recipientName: autoAssignCleaner.name,
          recipientRole: 'cleaner',
          channel: cleanTpl?.channel || 'Email & In-App',
          templateId: cleanTpl?.id,
          eventType: 'cleaning_assignment',
          subject: cleanTpl
            ? renderTemplateString(cleanTpl.subject, {
                ...vars,
                staff_name: autoAssignCleaner.name,
                task_description: cleaningTask.description,
              })
            : `[Turnover Assigned] ${propertyName} on ${checkOutDate}`,
          body: cleanTpl
            ? renderTemplateString(cleanTpl.body, {
                ...vars,
                staff_name: autoAssignCleaner.name,
                task_description: cleaningTask.description,
              })
            : cleaningTask.description,
          relatedTaskId: cleaningTaskId,
          relatedBookingId: bookingId,
          read: false,
          createdAt: nowIso,
        };
        store.notifications.unshift(cleanNotif);
        createdNotifications.push(cleanNotif);
      } else {
        // Default behavior requested: leave unassigned & send assignment task to Property Manager
        const pm =
          store.staffAccounts.find((a) => a.id === store.routingRules.defaultPropertyManagerId) ||
          store.staffAccounts.find((a) => a.role === 'admin');

        const pmTask: OpsTask = {
          id: `task-pm-${Date.now() + 1}`,
          type: 'pm_assign',
          status: 'assigned',
          priority: 'high',
          title: `Assign Cleaner: ${propertyName} Checkout (${checkOutDate})`,
          description: `Booking ${bookingId} (${guestName}) confirmed. Assign an active cleaner from "${cleanerGroup?.name || 'Active Cleaners'}" for checkout turnover on ${checkOutDate}.`,
          propertyId,
          propertyName,
          propertyAddress: propertyAddress || 'Ocean City, MD',
          bookingId,
          linkedTaskId: cleaningTaskId,
          categoryTag: 'PM Assignment',
          scheduledDate: checkOutDate,
          scheduledTime: '10:00 AM',
          assignedToId: pm?.id,
          assignedToName: pm?.name || 'Property Manager',
          assignedToEmail: pm?.email,
          createdBy: 'Automated Booking Trigger',
          createdAt: nowIso.split('T')[0],
          updatedAt: nowIso.split('T')[0],
        };
        store.tasks.unshift(pmTask);
        createdTasks.push(pmTask);

        const pmTpl = store.templates.find(
          (t) => t.eventType === 'pm_assignment_alert' && t.isActive
        );
        const pmNotif: OpsNotification = {
          id: `notif-pm-${Date.now()}-4`,
          recipientId: pm?.id || 'staff-admin-1',
          recipientName: pm?.name || 'Property Manager',
          recipientRole: 'admin',
          channel: pmTpl?.channel || 'Email & In-App',
          templateId: pmTpl?.id,
          eventType: 'pm_assignment_alert',
          subject: pmTpl
            ? renderTemplateString(pmTpl.subject, vars)
            : `[Assign Cleaner] ${propertyName} checkout on ${checkOutDate}`,
          body: pmTpl
            ? renderTemplateString(pmTpl.body, vars)
            : pmTask.description,
          relatedTaskId: cleaningTaskId,
          relatedBookingId: bookingId,
          read: false,
          createdAt: nowIso,
        };
        store.notifications.unshift(pmNotif);
        createdNotifications.push(pmNotif);
      }
    }

    saveOpsStore(store);

    return res.status(201).json({
      success: true,
      createdTasks,
      createdNotifications,
    });
  });

  // ==========================================================================
  // 4. CLEANING & MAINTENANCE TASK CREATION, ROUTING, ASSIGNMENT & STATUS
  // ==========================================================================

  router.post('/tasks', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};
    const type = b.type === 'maintenance' ? 'maintenance' : 'cleaning';
    const title = safeStr(b.title, 200);
    const description = safeStr(b.description, 1500);
    const propertyId = safeStr(b.propertyId, 60);
    const propertyName = safeStr(b.propertyName, 200);
    const propertyAddress = safeStr(b.propertyAddress, 250);
    const scheduledDate = safeStr(b.scheduledDate, 20);
    const scheduledTime = safeStr(b.scheduledTime, 30) || (type === 'cleaning' ? '10:00 AM' : '1:00 PM');
    const priority = ['low', 'normal', 'high', 'urgent'].includes(b.priority) ? b.priority : 'normal';
    const categoryTag = safeStr(b.categoryTag, 80) || (type === 'cleaning' ? 'Turnover' : 'General');
    const explicitAssigneeId = safeStr(b.assignedToId, 80);

    if (!title || !propertyName || !scheduledDate) {
      return res.status(400).json({ error: 'Title, property, and scheduled date are required.' });
    }

    let assignee = explicitAssigneeId
      ? store.staffAccounts.find((a) => a.id === explicitAssigneeId && a.active)
      : undefined;

    // Automatic routing if no explicit assignee was picked and auto-routing is enabled
    if (!assignee && type === 'maintenance' && store.routingRules.maintenanceRoutingMode === 'auto_by_specialty') {
      const maintGroup = store.groups.find((g) => g.id === store.routingRules.defaultMaintenanceGroupId);
      const techs = store.staffAccounts.filter(
        (a) =>
          a.active &&
          a.role === 'maintenance' &&
          (!maintGroup || maintGroup.memberIds.includes(a.id))
      );
      const needle = `${categoryTag} ${title} ${description}`.toLowerCase();
      assignee =
        techs.find((t) =>
          (t.specialty || '')
            .toLowerCase()
            .split(/[,&/\s]+/)
            .some((kw) => kw.length > 2 && needle.includes(kw))
        ) || techs[0];
    } else if (!assignee && type === 'cleaning' && store.routingRules.checkoutCleaningMode === 'auto_round_robin') {
      const cleanerGroup = store.groups.find((g) => g.id === store.routingRules.defaultCleanerGroupId);
      const cleaners = store.staffAccounts.filter(
        (a) =>
          a.active &&
          a.role === 'cleaner' &&
          (!cleanerGroup || cleanerGroup.memberIds.includes(a.id))
      );
      if (cleaners.length > 0) {
        assignee = cleaners[store.routingRules.roundRobinCleanerIndex % cleaners.length];
        store.routingRules.roundRobinCleanerIndex =
          (store.routingRules.roundRobinCleanerIndex + 1) % cleaners.length;
      }
    }

    const nowIso = new Date().toISOString();
    const taskId = `task-${type}-${Date.now()}`;
    const task: OpsTask = {
      id: taskId,
      type,
      status: assignee ? 'assigned' : 'unassigned',
      priority,
      title,
      description,
      propertyId: propertyId || 'custom',
      propertyName,
      propertyAddress: propertyAddress || 'Ocean City, MD',
      categoryTag,
      scheduledDate,
      scheduledTime,
      assignedToId: assignee?.id,
      assignedToName: assignee?.name,
      assignedToEmail: assignee?.email,
      assignedGroupId:
        type === 'cleaning'
          ? store.routingRules.defaultCleanerGroupId
          : store.routingRules.defaultMaintenanceGroupId,
      createdBy: req.staffSession!.name,
      createdAt: nowIso.split('T')[0],
      updatedAt: nowIso.split('T')[0],
    };

    store.tasks.unshift(task);

    let notification: OpsNotification | null = null;
    if (assignee) {
      const eventType = type === 'cleaning' ? 'cleaning_assignment' : 'maintenance_assignment';
      const tpl = store.templates.find((t) => t.eventType === eventType && t.isActive);
      const vars = {
        staff_name: assignee.name,
        property_name: propertyName,
        property_address: propertyAddress || 'Ocean City, MD',
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        task_title: title,
        task_description: description,
        priority: priority.toUpperCase(),
        booking_id: safeStr(b.bookingId, 60) || 'Direct Request',
      };
      const createdNotif: OpsNotification = {
        id: `notif-${Date.now()}`,
        recipientId: assignee.id,
        recipientName: assignee.name,
        recipientRole: type === 'cleaning' ? 'cleaner' : 'maintenance',
        channel: tpl?.channel || 'Email & In-App',
        templateId: tpl?.id,
        eventType,
        subject: tpl ? renderTemplateString(tpl.subject, vars) : `[Assigned] ${title}`,
        body: tpl ? renderTemplateString(tpl.body, vars) : description,
        relatedTaskId: taskId,
        read: false,
        createdAt: nowIso,
      };
      notification = createdNotif;
      store.notifications.unshift(createdNotif);
    }

    saveOpsStore(store);
    return res.status(201).json({ task, notification });
  });

  // Assign a cleaner or maintenance tech from active group (and complete any linked PM assignment task!)
  router.patch('/tasks/:taskId/assign', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const task = store.tasks.find((t) => t.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const staffId = safeStr(req.body?.staffId, 80);
    const staff = store.staffAccounts.find((a) => a.id === staffId && a.active);
    if (!staff) {
      return res.status(400).json({ error: 'Selected active staff member was not found.' });
    }

    const nowIso = new Date().toISOString();
    task.assignedToId = staff.id;
    task.assignedToName = staff.name;
    task.assignedToEmail = staff.email;
    task.status = 'assigned';
    task.updatedAt = nowIso.split('T')[0];

    // Auto-complete any Property Manager assignment prompt linked to this task
    store.tasks.forEach((t) => {
      if (t.type === 'pm_assign' && t.linkedTaskId === task.id) {
        t.status = 'completed';
        t.completionNotes = `Assigned to ${staff.name}`;
        t.updatedAt = nowIso.split('T')[0];
      }
    });

    const eventType = task.type === 'maintenance' ? 'maintenance_assignment' : 'cleaning_assignment';
    const tpl = store.templates.find((t) => t.eventType === eventType && t.isActive);
    const vars = {
      staff_name: staff.name,
      property_name: task.propertyName,
      property_address: task.propertyAddress,
      scheduled_date: task.scheduledDate,
      scheduled_time: task.scheduledTime,
      task_title: task.title,
      task_description: task.description,
      priority: task.priority.toUpperCase(),
      booking_id: task.bookingId || 'Direct Request',
    };

    const notification: OpsNotification = {
      id: `notif-assign-${Date.now()}`,
      recipientId: staff.id,
      recipientName: staff.name,
      recipientRole: staff.role === 'maintenance' ? 'maintenance' : 'cleaner',
      channel: tpl?.channel || 'Email & In-App',
      templateId: tpl?.id,
      eventType,
      subject: tpl ? renderTemplateString(tpl.subject, vars) : `[Assigned] ${task.title}`,
      body: tpl ? renderTemplateString(tpl.body, vars) : task.description,
      relatedTaskId: task.id,
      relatedBookingId: task.bookingId,
      read: false,
      createdAt: nowIso,
    };
    store.notifications.unshift(notification);

    saveOpsStore(store);
    return res.json({ task, notification });
  });

  // Update task status / completion notes (admin OR assigned staff member only)
  router.patch('/tasks/:taskId/status', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const session = req.staffSession!;
    const task = store.tasks.find((t) => t.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    if (session.role !== 'admin' && task.assignedToId !== session.userId) {
      return res.status(403).json({ error: 'You can only update tasks assigned to you.' });
    }

    const nextStatus = req.body?.status;
    if (!['unassigned', 'assigned', 'in_progress', 'completed'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid task status.' });
    }

    task.status = nextStatus;
    if (typeof req.body?.completionNotes === 'string') {
      task.completionNotes = safeStr(req.body.completionNotes, 1000);
    }
    task.updatedAt = new Date().toISOString().split('T')[0];

    // Notify Property Manager when a cleaner/tech completes a job
    if (nextStatus === 'completed' && session.role !== 'admin') {
      const pm =
        store.staffAccounts.find((a) => a.id === store.routingRules.defaultPropertyManagerId) ||
        store.staffAccounts.find((a) => a.role === 'admin');
      if (pm) {
        store.notifications.unshift({
          id: `notif-done-${Date.now()}`,
          recipientId: pm.id,
          recipientName: pm.name,
          recipientRole: 'admin',
          channel: 'In-App',
          eventType: task.type === 'maintenance' ? 'maintenance_assignment' : 'cleaning_assignment',
          subject: `[Completed] ${task.title} by ${session.name}`,
          body: `${session.name} marked "${task.title}" at ${task.propertyName} as COMPLETED.${task.completionNotes ? `\nNotes: ${task.completionNotes}` : ''}`,
          relatedTaskId: task.id,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    saveOpsStore(store);
    return res.json({ task });
  });

  // ==========================================================================
  // 5. ROUTING RULES CONFIGURATION (Admin / PM)
  // ==========================================================================

  router.put('/routing-rules', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};

    store.routingRules = {
      ...store.routingRules,
      autoCreateCheckoutCleaningTask: Boolean(b.autoCreateCheckoutCleaningTask),
      checkoutCleaningMode: b.checkoutCleaningMode === 'auto_round_robin' ? 'auto_round_robin' : 'pm_assign',
      maintenanceRoutingMode: b.maintenanceRoutingMode === 'pm_assign' ? 'pm_assign' : 'auto_by_specialty',
      autoSendGuestConfirmationOnBooking: Boolean(b.autoSendGuestConfirmationOnBooking),
      autoSendOwnerNotificationOnBooking: Boolean(b.autoSendOwnerNotificationOnBooking),
      defaultCleanerGroupId: safeStr(b.defaultCleanerGroupId, 80) || store.routingRules.defaultCleanerGroupId,
      defaultMaintenanceGroupId: safeStr(b.defaultMaintenanceGroupId, 80) || store.routingRules.defaultMaintenanceGroupId,
      defaultPropertyManagerId: safeStr(b.defaultPropertyManagerId, 80) || store.routingRules.defaultPropertyManagerId,
    };

    saveOpsStore(store);
    return res.json({ routingRules: store.routingRules });
  });

  // ==========================================================================
  // 6. CONTRACT BUILDER CRUD (Admin / PM)
  // ==========================================================================

  router.post('/contracts', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};
    const name = safeStr(b.name, 160);
    const headerTitle = safeStr(b.headerTitle, 200);
    if (!name || !headerTitle) {
      return res.status(400).json({ error: 'Contract name and header title are required.' });
    }

    const clauses = Array.isArray(b.clauses)
      ? b.clauses
          .filter((c: any) => c && typeof c.heading === 'string' && typeof c.body === 'string')
          .map((c: any, idx: number) => ({
            id: safeStr(c.id, 60) || `cl-${Date.now()}-${idx}`,
            heading: safeStr(c.heading, 200),
            body: safeStr(c.body, 4000),
          }))
      : [];

    const contract: ContractTemplate = {
      id: `ctr-${Date.now()}`,
      name,
      contractType: ['owner_management', 'guest_rental', 'vendor_service', 'custom'].includes(b.contractType)
        ? b.contractType
        : 'custom',
      targetGroupId: safeStr(b.targetGroupId, 80) || undefined,
      description: safeStr(b.description, 400),
      headerTitle,
      clauses,
      signatureBlock: safeStr(b.signatureBlock, 1000),
      updatedAt: new Date().toISOString().split('T')[0],
      createdBy: req.staffSession!.name,
    };

    store.contracts.unshift(contract);
    saveOpsStore(store);
    return res.status(201).json({ contract });
  });

  router.put('/contracts/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const idx = store.contracts.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Contract template not found.' });

    const b = req.body || {};
    const existing = store.contracts[idx];
    const clauses = Array.isArray(b.clauses)
      ? b.clauses.map((c: any, i: number) => ({
          id: safeStr(c.id, 60) || `cl-${Date.now()}-${i}`,
          heading: safeStr(c.heading, 200),
          body: safeStr(c.body, 4000),
        }))
      : existing.clauses;

    store.contracts[idx] = {
      ...existing,
      name: safeStr(b.name, 160) || existing.name,
      contractType: ['owner_management', 'guest_rental', 'vendor_service', 'custom'].includes(b.contractType)
        ? b.contractType
        : existing.contractType,
      targetGroupId: safeStr(b.targetGroupId, 80) || undefined,
      description: safeStr(b.description, 400),
      headerTitle: safeStr(b.headerTitle, 200) || existing.headerTitle,
      clauses,
      signatureBlock: safeStr(b.signatureBlock, 1000),
      updatedAt: new Date().toISOString().split('T')[0],
    };

    saveOpsStore(store);
    return res.json({ contract: store.contracts[idx] });
  });

  router.delete('/contracts/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    store.contracts = store.contracts.filter((c) => c.id !== req.params.id);
    saveOpsStore(store);
    return res.json({ deleted: true });
  });

  // ==========================================================================
  // 7. COMMUNICATION TEMPLATES CRUD (Owners, Guests, Cleaners, Maintenance)
  // ==========================================================================

  router.post('/templates', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};
    const name = safeStr(b.name, 160);
    const subject = safeStr(b.subject, 240);
    const body = safeStr(b.body, 5000);

    if (!name || !subject || !body) {
      return res.status(400).json({ error: 'Template name, subject, and body are required.' });
    }

    const template: CommunicationTemplate = {
      id: `tpl-${Date.now()}`,
      name,
      eventType: [
        'rental_contract',
        'owner_booking_notification',
        'guest_booking_confirmation',
        'cleaning_assignment',
        'cleaning_checkout_reminder',
        'maintenance_assignment',
        'pm_assignment_alert',
        'custom',
      ].includes(b.eventType)
        ? b.eventType
        : 'custom',
      audience: ['owner', 'guest', 'cleaner', 'maintenance', 'vendor', 'admin'].includes(b.audience)
        ? b.audience
        : 'guest',
      targetGroupId: safeStr(b.targetGroupId, 80) || undefined,
      channel: ['Email & In-App', 'Email Only', 'In-App & SMS'].includes(b.channel)
        ? b.channel
        : 'Email & In-App',
      subject,
      body,
      isActive: b.isActive !== false,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    store.templates.unshift(template);
    saveOpsStore(store);
    return res.status(201).json({ template });
  });

  router.put('/templates/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const idx = store.templates.findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Template not found.' });

    const b = req.body || {};
    const existing = store.templates[idx];
    store.templates[idx] = {
      ...existing,
      name: safeStr(b.name, 160) || existing.name,
      eventType: b.eventType || existing.eventType,
      audience: b.audience || existing.audience,
      targetGroupId: safeStr(b.targetGroupId, 80) || undefined,
      channel: b.channel || existing.channel,
      subject: safeStr(b.subject, 240) || existing.subject,
      body: safeStr(b.body, 5000) || existing.body,
      isActive: typeof b.isActive === 'boolean' ? b.isActive : existing.isActive,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    saveOpsStore(store);
    return res.json({ template: store.templates[idx] });
  });

  router.delete('/templates/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    store.templates = store.templates.filter((t) => t.id !== req.params.id);
    saveOpsStore(store);
    return res.json({ deleted: true });
  });

  // ==========================================================================
  // 8. GROUPS & STAFF ACCOUNT MANAGEMENT (Admin / PM)
  // ==========================================================================

  router.post('/groups', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};
    const name = safeStr(b.name, 120);
    if (!name) return res.status(400).json({ error: 'Group name is required.' });

    const group: ContactGroup = {
      id: `grp-${Date.now()}`,
      name,
      category: ['owner', 'guest', 'cleaner', 'maintenance', 'vendor', 'admin', 'custom'].includes(b.category)
        ? b.category
        : 'custom',
      description: safeStr(b.description, 400),
      isSystem: false,
      memberIds: Array.isArray(b.memberIds) ? b.memberIds.map((x: any) => safeStr(x, 80)).filter(Boolean) : [],
      customMembers: [],
      createdAt: new Date().toISOString().split('T')[0],
    };

    store.groups.push(group);
    saveOpsStore(store);
    return res.status(201).json({ group });
  });

  router.post('/groups/:id/members', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const b = req.body || {};
    if (b.staffId) {
      const sid = safeStr(b.staffId, 80);
      if (!group.memberIds.includes(sid)) {
        group.memberIds.push(sid);
      }
    } else {
      const name = safeStr(b.name, 120);
      const email = safeStr(b.email, 200);
      if (!name || !email) {
        return res.status(400).json({ error: 'Member name and email are required.' });
      }
      group.customMembers.push({
        id: `mem-${Date.now()}`,
        name,
        email,
        phone: safeStr(b.phone, 40),
        active: true,
        roleLabel: safeStr(b.roleLabel, 60) || group.name,
      });
    }

    saveOpsStore(store);
    return res.json({ group });
  });

  router.delete('/groups/:id/members/:memberId', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const mid = req.params.memberId;
    group.memberIds = group.memberIds.filter((id) => id !== mid);
    group.customMembers = group.customMembers.filter((m) => m.id !== mid);
    saveOpsStore(store);
    return res.json({ group });
  });

  router.delete('/groups/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found.' });
    if (group.isSystem) {
      return res.status(400).json({ error: 'Core system groups cannot be deleted.' });
    }
    store.groups = store.groups.filter((g) => g.id !== req.params.id);
    saveOpsStore(store);
    return res.json({ deleted: true });
  });

  // Create a new Cleaner or Maintenance Tech login account (and auto-add to active group!)
  router.post('/staff', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const b = req.body || {};
    const name = safeStr(b.name, 120);
    const email = safeStr(b.email, 200).toLowerCase();
    const phone = safeStr(b.phone, 40) || '(410) 555-0199';
    const role: OpsStaffRole = ['cleaner', 'maintenance', 'admin'].includes(b.role) ? b.role : 'cleaner';
    const specialty = safeStr(b.specialty, 160);
    const initialPassword = typeof b.password === 'string' ? b.password : '';
    const groupId = safeStr(b.groupId, 80);

    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid name and email are required.' });
    }
    if (store.staffAccounts.some((a) => a.email.toLowerCase() === email)) {
      return res.status(409).json({ error: `A staff account with email "${email}" already exists.` });
    }
    if (initialPassword && initialPassword.length < 6) {
      return res.status(400).json({ error: 'Initial password must be at least 6 characters.' });
    }

    const hashed = initialPassword ? hashPassword(initialPassword) : { salt: null, hash: null };
    const newId = `staff-${role}-${Date.now()}`;
    const newAccount = {
      id: newId,
      name,
      email,
      phone,
      role,
      specialty: specialty || (role === 'cleaner' ? 'Turnover Cleaning' : 'General Maintenance'),
      active: true,
      avatar:
        role === 'cleaner'
          ? 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80'
          : 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
      passwordSalt: hashed.salt,
      passwordHash: hashed.hash,
      createdAt: new Date().toISOString().split('T')[0],
    };

    store.staffAccounts.push(newAccount);

    const targetGroupId =
      groupId ||
      (role === 'cleaner'
        ? store.routingRules.defaultCleanerGroupId
        : role === 'maintenance'
        ? store.routingRules.defaultMaintenanceGroupId
        : '');
    const targetGroup = store.groups.find((g) => g.id === targetGroupId);
    if (targetGroup && !targetGroup.memberIds.includes(newId)) {
      targetGroup.memberIds.push(newId);
    }

    saveOpsStore(store);
    return res.status(201).json({ account: sanitizeAccount(newAccount), groups: store.groups });
  });

  router.patch('/staff/:id/active', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const acc = store.staffAccounts.find((a) => a.id === req.params.id);
    if (!acc) return res.status(404).json({ error: 'Staff account not found.' });
    acc.active = Boolean(req.body?.active);
    saveOpsStore(store);
    return res.json({ account: sanitizeAccount(acc) });
  });

  // ==========================================================================
  // 9. STAFF MESSAGING & NOTIFICATIONS (Staff <-> Property Manager)
  // ==========================================================================

  router.post('/messages', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const session = req.staffSession!;
    const body = safeStr(req.body?.body, 2000);
    const taskId = safeStr(req.body?.taskId, 80) || undefined;

    if (!body) return res.status(400).json({ error: 'Message text cannot be empty.' });

    let threadStaffId = session.userId;
    let recipientId = store.routingRules.defaultPropertyManagerId;

    if (session.role === 'admin') {
      const requestedStaffId = safeStr(req.body?.threadStaffId, 80);
      const targetStaff = store.staffAccounts.find((a) => a.id === requestedStaffId);
      if (!targetStaff) {
        return res.status(400).json({ error: 'Target staff member not found.' });
      }
      threadStaffId = targetStaff.id;
      recipientId = targetStaff.id;
    }

    const nowIso = new Date().toISOString();
    const message = {
      id: `msg-${Date.now()}`,
      threadStaffId,
      senderId: session.userId,
      senderName: session.name,
      senderRole: session.role,
      recipientId,
      taskId,
      body,
      createdAt: nowIso,
      read: false,
    };

    store.messages.push(message);

    // Create an in-app notification for the recipient
    const recipientAccount = store.staffAccounts.find((a) => a.id === recipientId);
    if (recipientAccount) {
      store.notifications.unshift({
        id: `notif-msg-${Date.now()}`,
        recipientId: recipientAccount.id,
        recipientName: recipientAccount.name,
        recipientRole: recipientAccount.role,
        channel: 'In-App',
        eventType: 'custom',
        subject: `New message from ${session.name}`,
        body,
        relatedTaskId: taskId,
        read: false,
        createdAt: nowIso,
      });
    }

    saveOpsStore(store);
    return res.status(201).json({ message });
  });

  router.patch('/notifications/:id/read', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const session = req.staffSession!;
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (!notif) return res.status(404).json({ error: 'Notification not found.' });

    if (session.role !== 'admin' && notif.recipientId !== session.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    notif.read = true;
    saveOpsStore(store);
    return res.json({ notification: notif });
  });

  router.post('/notifications/mark-all-read', requireStaffAuth, (req: AuthenticatedRequest, res) => {
    const store = loadOpsStore();
    const session = req.staffSession!;
    store.notifications.forEach((n) => {
      if (session.role === 'admin' || n.recipientId === session.userId) {
        n.read = true;
      }
    });
    saveOpsStore(store);
    return res.json({ success: true });
  });

  return router;
}
