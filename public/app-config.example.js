/** Copy → app-config.js rồi điền sau */
export const APP_CONFIG = {
    brand: {
        name: 'Em Bé Nhảy',
        domain: 'embenhay.cloud',
        tagline: 'Chạm mẫu thích → tải ảnh bé → nhận clip dễ thương.',
        slug: 'embenhay'
    },

    firebase: {
        apiKey: '',
        authDomain: '',
        projectId: '',
        storageBucket: '',
        messagingSenderId: '',
        appId: '',
        measurementId: ''
    },

    adminEmails: [],

    r2: {
        uploadWorkerUrl: '',
        templatesJsonUrl: 'https://pub-4496e76c4ba34c28980998855e485fbd.r2.dev/api/template.json'
    },

    bank: {
        bankId: 'OCB',
        accountNo: 'CASS0965951536',
        accountName: 'VAN DINH HOANG'
    },

    /** Mỗi lần tạo video trừ bao nhiêu lượt (credit) */
    videoCostCredits: 1,

    /** Gói nạp VNĐ — cộng lượt tạo video (credit) */
    topupPackages: [
        { id: 'goi_30k', name: 'Gói 30.000đ', amount: 30000, credits: 1, note: 'Được 1 video' },
        { id: 'goi_100k', name: 'Gói 100.000đ', amount: 100000, credits: 4, featured: true, note: 'Được 4 video' },
        { id: 'goi_500k', name: 'Gói 500.000đ', amount: 500000, credits: 20, note: 'Được 20 video' }
    ],

    /** Video mẫu (để trống url nếu chưa có — hoặc dùng /api/templates) */
    sampleVideos: []
};

export const firebaseConfig = APP_CONFIG.firebase;
export const ADMIN_EMAILS = APP_CONFIG.adminEmails;
