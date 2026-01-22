# 🔍 Notification Troubleshooting Guide

## Issue: Plant Manager Not Receiving Notifications

### Quick Diagnostic Steps

#### Step 1: Run the Debug Script
```bash
cd d:\Cumulus Clad\STP_NTC_infra\backend
node debug-notifications.js
```

This will show:
- ✅ If the `notification_read_status` table exists
- ✅ If there are any tasks with status 'SubmittedToPlantManager'
- ✅ If Plant Manager users exist
- ✅ What notifications would be generated
- ✅ Current unread count

---

## Common Issues & Solutions

### Issue 1: Migration Not Run

**Symptoms:**
- Table `notification_read_status` doesn't exist
- Database errors in backend logs

**Solution:**
```bash
cd d:\Cumulus Clad\STP_NTC_infra\backend
npx prisma migrate dev --name add_notification_read_status
```

Wait for it to complete, then restart backend:
```bash
npm run dev
```

---

### Issue 2: Backend Server Not Restarted

**Symptoms:**
- Table exists but notifications still don't work
- Old code is running

**Solution:**
1. Stop the backend server (Ctrl+C in terminal)
2. Restart it:
   ```bash
   npm run dev
   ```
3. Check the console for any startup errors

---

### Issue 3: No Tasks Submitted Yet

**Symptoms:**
- Debug script shows 0 submitted tasks
- Unread count is 0

**Solution:**
1. Login as Process Engineer
2. Create a task or open existing task
3. Mark it as "Completed"
4. Click "Submit for Approval" button
5. Check task status is 'SubmittedToPlantManager'
6. Login as Plant Manager
7. Click notification bell

---

### Issue 4: Browser Cache/Frontend Not Updated

**Symptoms:**
- Backend working but frontend shows nothing
- Browser console errors

**Solution:**
1. **Hard refresh the browser:**
   - Chrome/Edge: Ctrl + Shift + R
   - Firefox: Ctrl + F5

2. **Check browser console:**
   - Press F12
   - Go to "Console" tab
   - Look for errors (red messages)
   - Look for network requests to `/api/notifications`

3. **Clear browser cache:**
   - Settings → Privacy → Clear browsing data
   - Select "Cached images and files"
   - Click "Clear data"

---

### Issue 5: API Endpoint Not Being Called

**Symptoms:**
- No network requests in browser dev tools
- Frontend doesn't call backend

**Solution:**

Check the browser Network tab:
1. Press F12 → Network tab
2. Click the notification bell icon
3. Look for request to `/api/notifications`
4. If missing, frontend code issue

**Check:**
```javascript
// Open browser console and run:
fetch('/api/notifications')
  .then(r => r.json())
  .then(data => console.log('Notifications:', data))
  .catch(err => console.error('Error:', err));
```

---

### Issue 6: Database Connection Issues

**Symptoms:**
- Backend logs show database errors
- Connection refused errors

**Solution:**

1. **Check PostgreSQL is running:**
   ```bash
   # Check if PostgreSQL service is running
   # Windows: services.msc → look for PostgreSQL
   ```

2. **Check DATABASE_URL in .env:**
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/stp_operations"
   ```

3. **Test connection:**
   ```bash
   npx prisma db pull
   ```

---

## Step-by-Step Verification Process

### ✅ Checklist

1. **Database Migration**
   - [ ] Run: `node debug-notifications.js`
   - [ ] Verify table exists
   - [ ] If no: Run `npx prisma migrate dev`

2. **Backend Server**
   - [ ] Stop backend server (Ctrl+C)
   - [ ] Start: `npm run dev`
   - [ ] Check for errors in console
   - [ ] Verify server is running on correct port

3. **Test Data**
   - [ ] Login as Process Engineer
   - [ ] Submit a task to Plant Manager
   - [ ] Run debug script again
   - [ ] Verify task appears in "submitted tasks"

4. **Frontend**
   - [ ] Login as Plant Manager
   - [ ] Hard refresh browser (Ctrl+Shift+R)
   - [ ] Open browser console (F12)
   - [ ] Click notification bell
   - [ ] Check Network tab for API call
   - [ ] Check Console tab for errors

5. **API Response**
   - [ ] In Network tab, click on `/api/notifications` request
   - [ ] Check "Response" tab
   - [ ] Should see array of notifications
   - [ ] Check "Preview" for notification structure

---

## Manual API Test

Open browser console (F12) and run:

```javascript
// Get notifications
fetch('/api/notifications?limit=50', {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('token')}`
  }
})
.then(r => r.json())
.then(data => {
  console.log('Notifications:', data);
  console.log('Count:', data.data.notifications.length);
})
.catch(err => console.error('Error:', err));

// Get unread count
fetch('/api/notifications/unread-count', {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('token')}`
  }
})
.then(r => r.json())
.then(data => {
  console.log('Unread count:', data.data.count);
})
.catch(err => console.error('Error:', err));
```

---

## Expected Behavior

### When Task is Submitted:

1. **Process Engineer submits task**
   - Task status → 'SubmittedToPlantManager'
   - Database updated

2. **Plant Manager clicks bell**
   - API call to `/api/notifications`
   - Backend queries tasks with status 'SubmittedToPlantManager'
   - Returns notifications array
   - Frontend displays in notification panel

3. **Notification Badge**
   - API call to `/api/notifications/unread-count`
   - Backend counts unread notifications
   - Badge shows count

---

## Backend Logs to Check

Look for these in backend console:

```
✓ Database migration completed successfully
Server is running on port 3000
GET /api/notifications 200 - - ms
GET /api/notifications/unread-count 200 - - ms
```

**If you see errors like:**
- `relation "notification_read_status" does not exist` → Run migration
- `Connection refused` → PostgreSQL not running
- `401 Unauthorized` → Login issue, check token

---

## Quick Fix Commands

```bash
# 1. Navigate to backend
cd d:\Cumulus Clad\STP_NTC_infra\backend

# 2. Run debug script
node debug-notifications.js

# 3. If table missing, run migration
npx prisma migrate dev --name add_notification_read_status

# 4. Restart backend
# Ctrl+C to stop, then:
npm run dev

# 5. In browser
# Hard refresh: Ctrl+Shift+R
# Clear cache and refresh
```

---

## Still Not Working?

Please provide:

1. **Output of debug script:**
   ```bash
   node debug-notifications.js
   ```

2. **Backend console output** (last 20 lines)

3. **Browser console errors** (F12 → Console tab, screenshot red errors)

4. **Network request details:**
   - F12 → Network tab
   - Click notification bell
   - Screenshot the `/api/notifications` request

5. **Task status verification:**
   - Open task details
   - Confirm status is 'SubmittedToPlantManager'

This will help me pinpoint the exact issue!
