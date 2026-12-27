# claw-rl Plugin Safe Deployment Guide

## Test Results

✅ All tests passed:
- TypeScript compilation succeeded
- Bridge module working
- JSON-RPC communication tests passed (6/6)
- Plugin metadata correct
- Compiled files present

## Safe Deployment Steps

### Step 1: Back up the current configuration

```bash
cp ~/.openclaw/openclaw.json ~/.openclaw/openclaw.json.backup.$(date +%Y%m%d_%H%M%S)
```

### Step 2: Disable the contextEngine slot

Edit `~/.openclaw/openclaw.json` and make sure:

```json
{
  "plugins": {
    "slots": {},  // Clear slots; do not replace the legacy context engine
    "entries": {
      "claw-rl": {
        "enabled": true,
        "config": { ... }
      }
    }
  }
}
```

### Step 3: Watch the OpenClaw logs

Open a terminal and keep watching the logs:

```bash
openclaw logs --follow | grep -E "claw-rl|Context engine|registerContextEngine"
```

### Step 4: Restart the OpenClaw Gateway

```bash
openclaw gateway restart
```

### Step 5: Verify the plugin status

```bash
openclaw plugins list | grep -A 3 "claw-rl"
```

Expected output:
- Status: `loaded` (not `disabled`)
- No error logs

### Step 6: Test the plugin functionality

In a new OpenClaw session, try calling the tool:

```
learning_status
```

Expected response:
```json
{
  "initialized": true,
  "components": {
    "binary_rl": true,
    "opd_hint": true,
    "learning_loop": true
  }
}
```

### Step 7: Enable the contextEngine slot (optional)

If Step 6 succeeds, you can try enabling contextEngine:

```json
{
  "plugins": {
    "slots": {
      "contextEngine": "claw-rl"
    },
    "entries": {
      "claw-rl": {
        "enabled": true,
        "config": { ... }
      }
    }
  }
}
```

Then restart the Gateway and watch the logs.

## Rollback Plan

If problems occur:

1. Restore the backup configuration:
   ```bash
   cp ~/.openclaw/openclaw.json.backup.XXXXXX ~/.openclaw/openclaw.json
   ```

2. Restart the Gateway:
   ```bash
   openclaw gateway restart
   ```

3. Disable the plugin:
   ```bash
   openclaw plugins disable claw-rl
   ```

## Known Issues

1. **contextEngine slot issue**: If you see `Context engine "claw-rl" is not registered`, there is a problem with Context Engine registration; check the API signature.

2. **Hook event names**: Use the correct event names (`session_start` instead of `before_session_start`).

3. **Bridge fails to start**: Check PYTHONPATH and the Python path configuration.
