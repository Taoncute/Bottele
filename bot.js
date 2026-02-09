const { Telegraf, Markup, session } = require('telegraf');
const { Sequelize, DataTypes } = require('sequelize');

// --- CẤU HÌNH ---
const TOKEN = "8435659667:AAGK1zWRbkc1Y-XG6uaFz0nu1wW9k9WNH0Q ";
const ADMIN_ID = 7803422532;
const BANK_INFO = "Vietcombank 7773280093 - LAM PHU QUY";

// --- DATABASE ---
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './bot_database.sqlite',
    logging: false
});

const User = sequelize.define('User', {
    telegramId: { type: DataTypes.BIGINT, unique: true },
    username: DataTypes.STRING,
    balance: { type: DataTypes.FLOAT, defaultValue: 0 }
});

const Product = sequelize.define('Product', {
    name: DataTypes.STRING,
    price: DataTypes.FLOAT,
    category: DataTypes.STRING // 'acc' or 'code'
});

const Transaction = sequelize.define('Transaction', {
    amount: DataTypes.FLOAT,
    type: { type: DataTypes.STRING }, // 'deposit', 'purchase'
    status: { type: DataTypes.STRING, defaultValue: 'pending' }, // 'pending', 'approved', 'rejected'
    description: DataTypes.STRING
});

const Order = sequelize.define('Order', {
    status: { type: DataTypes.STRING, defaultValue: 'pending' }, // 'pending', 'completed'
    details: DataTypes.TEXT
});

User.hasMany(Transaction);
User.hasMany(Order);
Product.hasMany(Order);
Order.belongsTo(Product);

sequelize.sync();

// --- BOT LOGIC ---
const bot = new Telegraf(TOKEN);
bot.use(session());

// Middleware để tạo user nếu chưa có
bot.use(async (ctx, next) => {
    if (ctx.from) {
        const [user] = await User.findOrCreate({
            where: { telegramId: ctx.from.id },
            defaults: { username: ctx.from.username || 'Anonymous' }
        });
        ctx.dbUser = user;
    }
    return next();
});

bot.start((ctx) => {
    ctx.reply(`Chào mừng ${ctx.from.username}!\nSố dư: ${ctx.dbUser.balance.toLocaleString()} VNĐ\n\n/nap - Nạp tiền\n/mua - Mua Acc/Code\n/lichsu - Lịch sử GD`);
});

bot.command('nap', (ctx) => {
    const msg = `💳 THÔNG TIN CHUYỂN KHOẢN\n--------------------------\nNgân hàng: ${BANK_INFO}\nNội dung: NAP ${ctx.from.id}\n--------------------------\nSau khi chuyển khoản, nhấn nút dưới để gửi yêu cầu.`;
    ctx.reply(msg, Markup.inlineKeyboard([
        Markup.button.callback('Gửi yêu cầu duyệt', 'request_deposit')
    ]));
});

bot.command('mua', async (ctx) => {
    const products = await Product.findAll();
    if (products.length === 0) return ctx.reply('Hiện chưa có sản phẩm nào.');
    
    let text = "🛒 DANH SÁCH SẢN PHẨM:\n\n";
    const buttons = products.map(p => [Markup.button.callback(`Mua ${p.name} - ${p.price.toLocaleString()} VNĐ`, `buy_${p.id}`)]);
    ctx.reply(text, Markup.inlineKeyboard(buttons));
});

bot.command('lichsu', async (ctx) => {
    const txs = await Transaction.findAll({ where: { UserId: ctx.dbUser.id }, limit: 5, order: [['createdAt', 'DESC']] });
    const orders = await Order.findAll({ where: { UserId: ctx.dbUser.id }, include: [Product], limit: 5, order: [['createdAt', 'DESC']] });

    let res = "📜 LỊCH SỬ GIAO DỊCH:\n\n";
    txs.forEach(t => {
        const icon = t.status === 'approved' ? '✅' : (t.status === 'pending' ? '⏳' : '❌');
        res += `${icon} ${t.type === 'deposit' ? 'Nạp' : 'Trừ'}: ${t.amount.toLocaleString()} VNĐ\n`;
    });

    if (orders.length > 0) {
        res += "\n📦 ĐƠN HÀNG:\n";
        orders.forEach(o => {
            res += `🔹 ${o.Product.name}: ${o.status === 'completed' ? 'Xong' : 'Chờ'}\n${o.details ? `   ➡️ ${o.details}\n` : ''}`;
        });
    }
    ctx.reply(res);
});

// Admin Command: /add [tên] [giá] [loại]
bot.command('add', async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const args = ctx.message.text.split(' ');
    if (args.length < 4) return ctx.reply('Sử dụng: /add [tên] [giá] [acc/code]');
    const [, name, price, category] = args;
    await Product.create({ name, price: parseFloat(price), category });
    ctx.reply(`Đã thêm: ${name}`);
});

// Callback Handlers
bot.on('callback_query', async (ctx) => {
    const data = ctx.callbackQuery.data;

    if (data === 'request_deposit') {
        ctx.answerCbQuery();
        ctx.reply('Vui lòng nhập số tiền bạn đã nạp:');
        ctx.session = { state: 'waiting_deposit_amount' };
    }

    if (data.startsWith('approve_')) {
        const txId = data.split('_')[1];
        const tx = await Transaction.findByPk(txId);
        if (tx && tx.status === 'pending') {
            tx.status = 'approved';
            await tx.save();
            const user = await User.findByPk(tx.UserId);
            user.balance += tx.amount;
            await user.save();
            bot.telegram.sendMessage(user.telegramId, `✅ Nạp tiền thành công! +${tx.amount.toLocaleString()} VNĐ`);
            ctx.editMessageText(`Đã duyệt nạp ${tx.amount.toLocaleString()} cho ${user.username}`);
        }
    }

    if (data.startsWith('buy_')) {
        const pId = data.split('_')[1];
        const product = await Product.findByPk(pId);
        if (ctx.dbUser.balance < product.price) return ctx.reply('❌ Không đủ tiền!');
        
        const order = await Order.create({ UserId: ctx.dbUser.id, ProductId: product.id });
        bot.telegram.sendMessage(ADMIN_ID, `📦 ĐƠN MỚI: ${ctx.from.username} mua ${product.name}\nNhấn nút để duyệt và gửi hàng:`, Markup.inlineKeyboard([
            Markup.button.callback('Duyệt & Gửi hàng', `order_approve_${order.id}`)
        ]));
        ctx.editMessageText(`Đã gửi yêu cầu mua ${product.name}. Chờ Admin check!`);
    }

    if (data.startsWith('order_approve_')) {
        const orderId = data.split('_')[2];
        ctx.session = { state: 'waiting_order_details', orderId };
        ctx.reply('Nhập thông tin (Acc/Code) để gửi cho khách:');
    }
});

// Message Handler for states
bot.on('text', async (ctx) => {
    const state = ctx.session?.state;

    if (state === 'waiting_deposit_amount') {
        const amount = parseFloat(ctx.message.text);
        if (isNaN(amount)) return ctx.reply('Nhập số tiền hợp lệ!');
        
        const tx = await Transaction.create({ amount, type: 'deposit', UserId: ctx.dbUser.id });
        bot.telegram.sendMessage(ADMIN_ID, `🔔 NẠP TIỀN: ${ctx.from.username} nạp ${amount.toLocaleString()} VNĐ`, Markup.inlineKeyboard([
            [Markup.button.callback('Duyệt ✅', `approve_${tx.id}`), Markup.button.callback('Từ chối ❌', `reject_${tx.id}`)]
        ]));
        ctx.reply('Đã gửi yêu cầu duyệt nạp tiền!');
        ctx.session = null;
    }

    if (state === 'waiting_order_details' && ctx.from.id === ADMIN_ID) {
        const order = await Order.findByPk(ctx.session.orderId, { include: [Product, User] });
        if (order && order.status === 'pending') {
            const user = order.User;
            const product = order.Product;
            
            if (user.balance >= product.price) {
                user.balance -= product.price;
                await user.save();
                order.status = 'completed';
                order.details = ctx.message.text;
                await order.save();
                
                await Transaction.create({ amount: product.price, type: 'purchase', status: 'approved', UserId: user.id });
                bot.telegram.sendMessage(user.telegramId, `🎉 ĐƠN HÀNG XONG!\nSản phẩm: ${product.name}\nNội dung: ${order.details}`);
                ctx.reply('Đã giao hàng thành công!');
            }
        }
        ctx.session = null;
    }
});

bot.launch().then(() => console.log('Bot JS is running...'));
