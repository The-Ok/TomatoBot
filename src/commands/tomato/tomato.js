
const { Client, GatewayIntentBits, AttachmentBuilder } = require('discord.js');
const { createCanvas, loadImage } = require('canvas');
const GIFEncoder = require('gifencoder');
const readline = require('readline');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { finished } = require('stream/promises');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

async function startBot() {
    console.log('TomatoBot');

    const token = await ask('Enter your Discord bot token: ');
    rl.close();

    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent
        ]
    });

    client.once('ready', () => {
        console.log(`TomatoBot online as ${client.user.tag}`);
        console.log('Use !tomato @user to throw tomatoes!');
    });

    client.on('messageCreate', async message => {
        if (message.author.bot) return;
        if (!message.content.startsWith('!tomato')) return;

        const target = message.mentions.users.first();

        if (!target) {
            return message.reply('You need to mention someone, example: !tomato @user');
        }

        await message.channel.sendTyping();

        let filePath;

        try {
            const avatarURL = target.displayAvatarURL({
                extension: 'png',
                size: 512
            });

            const avatar = await loadImage(avatarURL);

            const width = 512;
            const height = 512;
            const canvas = createCanvas(width, height);
            const ctx = canvas.getContext('2d');

            filePath = path.join(
                os.tmpdir(),
                `tomato-${Date.now()}.gif`
            );

            const encoder = new GIFEncoder(width, height);
            const output = fs.createWriteStream(filePath);

            encoder.createReadStream().pipe(output);

            encoder.start();
            encoder.setRepeat(0);
            encoder.setDelay(70);
            encoder.setQuality(10);

            const frames = 36;

            for (let frame = 0; frame < frames; frame++) {
                // Draw the user's profile picture
                ctx.clearRect(0, 0, width, height);
                ctx.drawImage(avatar, 0, 0, width, height);

                // Draw several flying tomatoes
                for (let i = 0; i < 4; i++) {
                    const progress = (frame / frames + i / 4) % 1;

                    const x = -80 + progress * 680;
                    const y = 70 + i * 115 +
                        Math.sin(progress * Math.PI * 4 + i) * 55;

                    const size = 22 + i * 3;
                    const rotation = progress * Math.PI * 8;

                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(rotation);

                    // Tomato body
                    ctx.fillStyle = '#ed2020';
                    ctx.beginPath();
                    ctx.arc(0, 0, size, 0, Math.PI * 2);
                    ctx.fill();

                    // Tomato highlight
                    ctx.fillStyle = '#ff7777';
                    ctx.beginPath();
                    ctx.arc(-size / 3, -size / 3, size / 4, 0, Math.PI * 2);
                    ctx.fill();

                    // Green tomato leaves
                    ctx.fillStyle = '#238b28';
                    ctx.beginPath();
                    ctx.moveTo(0, -size);
                    ctx.lineTo(-size / 2, -size * 1.5);
                    ctx.lineTo(-size / 5, -size * 0.7);
                    ctx.lineTo(size / 2, -size * 1.5);
                    ctx.lineTo(size / 4, -size * 0.6);
                    ctx.closePath();
                    ctx.fill();

                    ctx.restore();
                }

                encoder.addFrame(ctx);
            }

            encoder.finish();

            await finished(output);

            const attachment = new AttachmentBuilder(filePath, {
                name: 'tomato-attack.gif'
            });

            await message.reply({
                content: `🍅 **${target.username} IS GETTING TOMATO'D!** 🍅`,
                files: [attachment]
            });

        } catch (error) {
            console.error('Tomato error:', error);
            message.reply('❌ Something went wrong making the tomato GIF!');
        } finally {
            if (filePath && fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
    });

    await client.login(token);
}

startBot().catch(console.error);
