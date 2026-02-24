/**
 * Message-ID Generator with Custom Placeholder Support
 * Supports dynamic placeholders for generating unique Message-IDs
 */

/**
 * Generate random characters from a given charset
 * @param {string} charset - Character set to use
 * @param {number} length - Length of random string
 * @returns {string} Random string
 */
function generateRandom(charset, length) {
    let result = '';
    for (let i = 0; i < length; i++) {
        result += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return result;
}

/**
 * Convert ASCII text to hexadecimal
 * @param {string} text - ASCII text to convert
 * @returns {string} Hexadecimal representation
 */
function asciiToHex(text) {
    return text.split('').map(char => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

/**
 * Generate RFC-2822 compliant date string for a given timezone
 * @param {string} timezone - Timezone identifier
 * @returns {string} RFC-2822 date string
 */
function generateRFCDate(timezone) {
    const now = new Date();

    // Timezone offset mappings
    const timezoneOffsets = {
        'UTC': '+0000',
        'EST': '-0500',
        'EDT': '-0400',
        'IST': '+0530'
    };

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Convert to IST (UTC+5:30)
    const istTime = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));

    const dayName = days[istTime.getUTCDay()];
    const day = istTime.getUTCDate().toString().padStart(2, '0');
    const month = months[istTime.getUTCMonth()];
    const year = istTime.getUTCFullYear();
    const hours = istTime.getUTCHours().toString().padStart(2, '0');
    const minutes = istTime.getUTCMinutes().toString().padStart(2, '0');
    const seconds = istTime.getUTCSeconds().toString().padStart(2, '0');
    const offset = timezoneOffsets[timezone] || '+0530';

    return `${dayName}, ${day} ${month} ${year} ${hours}:${minutes}:${seconds} ${offset}`;
}

/**
 * Process a single placeholder and return its generated value
 * @param {string} placeholder - The placeholder string (e.g., "bigchar(10)")
 * @param {string} domain - The sender domain for {{Domain}} replacement
 * @returns {string} Generated value
 */
function processPlaceholder(placeholder, domain = 'example.com') {
    // Remove whitespace
    placeholder = placeholder.trim();

    // Extract function name and parameter (allow digits in function names like ascii2hex)
    const match = placeholder.match(/^([a-zA-Z_0-9]+)\(([^)]*)\)$/);
    if (!match) {
        // Not a function-style placeholder, check for special cases
        if (placeholder === 'timestamp') {
            return Math.floor(Date.now() / 1000).toString();
        }
        return placeholder; // Return as-is if not recognized
    }

    const [, funcName, param] = match;
    const length = parseInt(param) || 0;

    // Character sets
    const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
    const DIGITS = '0123456789';
    const HEX = '0123456789abcdef';

    switch (funcName.toLowerCase()) {
        // Character generators
        case 'bigchar':
            return generateRandom(UPPERCASE, length);

        case 'smallchar':
            return generateRandom(LOWERCASE, length);

        case 'mixsmallbigchar':
            return generateRandom(LOWERCASE + UPPERCASE, length);

        case 'num':
            return generateRandom(DIGITS, length);

        // Alphanumeric generators
        case 'mixsmallalphanum':
            return generateRandom(LOWERCASE + DIGITS, length);

        case 'mixbigalphanum':
            return generateRandom(UPPERCASE + DIGITS, length);

        case 'mixall':
            return generateRandom(LOWERCASE + UPPERCASE + DIGITS, length);

        // Hex generator
        case 'hexdigit':
            return generateRandom(HEX, length);

        // ASCII to Hex converter
        case 'ascii2hex':
            return asciiToHex(param);

        // RFC Date generators
        case 'rfc_date_utc':
            return generateRFCDate('UTC');

        case 'rfc_date_est':
            return generateRFCDate('EST');

        case 'rfc_date_edt':
            return generateRFCDate('EDT');

        case 'rfc_date_ist':
            return generateRFCDate('IST');

        default:
            return placeholder; // Return original if not recognized
    }
}

/**
 * Generate a unique Message-ID from a template string
 * @param {string} template - Template string with placeholders
 * @param {string} domain - The sender domain for {{Domain}} replacement
 * @returns {string} Generated Message-ID
 */
function generateMessageId(template, domain = 'example.com') {
    if (!template || !template.trim()) {
        // Generate default Message-ID if no template provided
        const timestamp = Math.floor(Date.now() / 1000);
        const random = generateRandom('abcdefghijklmnopqrstuvwxyz0123456789', 16);
        return `<${timestamp}.${random}@${domain}>`;
    }

    let result = template;

    // Replace {{Domain}} with actual domain
    result = result.replace(/\{\{Domain\}\}/gi, domain);

    // Replace <?=time()?> with timestamp in YYYYMMDDHHMMSS format (IST)
    result = result.replace(/<\?=time\(\)\?>/g, () => {
        const now = new Date();
        // Convert to IST (UTC+5:30)
        const istTime = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
        const year = istTime.getUTCFullYear();
        const month = String(istTime.getUTCMonth() + 1).padStart(2, '0');
        const day = String(istTime.getUTCDate()).padStart(2, '0');
        const hours = String(istTime.getUTCHours()).padStart(2, '0');
        const minutes = String(istTime.getUTCMinutes()).padStart(2, '0');
        const seconds = String(istTime.getUTCSeconds()).padStart(2, '0');
        return `${year}${month}${day}${hours}${minutes}${seconds}`;
    });

    // Replace [[timestamp]] with current Unix timestamp
    result = result.replace(/\[\[timestamp\]\]/gi, Math.floor(Date.now() / 1000).toString());

    // Process all [[placeholder(param)]] patterns
    const placeholderRegex = /\[\[([^\]]+)\]\]/g;
    result = result.replace(placeholderRegex, (match, placeholder) => {
        return processPlaceholder(placeholder, domain);
    });

    // Ensure the result is wrapped in < > if not already
    result = result.trim();
    if (!result.startsWith('<')) {
        result = '<' + result;
    }
    if (!result.endsWith('>')) {
        result = result + '>';
    }

    return result;
}

/**
 * Validate if a Message-ID is RFC-compliant
 * @param {string} messageId - Message-ID to validate
 * @returns {boolean} True if valid
 */
function validateMessageId(messageId) {
    // Basic RFC-2822 Message-ID validation
    const messageIdRegex = /^<[^<>@\s]+@[^<>@\s]+>$/;
    return messageIdRegex.test(messageId);
}

module.exports = {
    generateMessageId,
    validateMessageId,
    processPlaceholder
};
