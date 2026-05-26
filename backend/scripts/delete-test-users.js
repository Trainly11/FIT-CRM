import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();
const ADMIN_EMAIL_FALLBACK = 'mtnvch@mail.ru';
const REQUIRED_CONFIRMATION = 'true';

async function main() {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL || ADMIN_EMAIL_FALLBACK);
  const isConfirmed = process.env.CONFIRM_DELETE_TEST_USERS === REQUIRED_CONFIRMATION;

  if (!isConfirmed) {
    console.log('Удаление тестовых пользователей НЕ выполнено.');
    console.log('');
    console.log('Чтобы запустить одноразовую очистку, передайте env-переменную:');
    console.log('CONFIRM_DELETE_TEST_USERS=true');
    console.log('');
    console.log(`Админ, который будет сохранён: ${adminEmail}`);
    console.log('Пример для Render Shell:');
    console.log(`CONFIRM_DELETE_TEST_USERS=true ADMIN_EMAIL="${adminEmail}" npm run users:delete-test`);
    return;
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true
    },
    orderBy: {
      id: 'asc'
    }
  });

  const adminUser = users.find(user => normalizeEmail(user.email) === adminEmail);

  if (!adminUser) {
    throw new Error(`Admin user "${adminEmail}" not found. Delete aborted.`);
  }

  const usersToDelete = users.filter(user => normalizeEmail(user.email) !== adminEmail);
  const userIdsToDelete = usersToDelete.map(user => user.id);

  if (usersToDelete.length === 0) {
    console.log(`Пользователей для удаления нет. Админ сохранён: ${adminUser.email}`);
    return;
  }

  console.log(`Админ будет сохранён: ${adminUser.email} (id=${adminUser.id})`);
  console.log('');
  console.log(`Будут удалены пользователи (${usersToDelete.length}):`);
  usersToDelete.forEach(user => {
    const name = user.name ? `, name="${user.name}"` : '';
    console.log(`- id=${user.id}, email=${user.email}${name}`);
  });

  const counts = await getRelatedDataCounts(userIdsToDelete);
  console.log('');
  console.log('Связанные данные, которые будут удалены каскадом:');
  Object.entries(counts).forEach(([label, count]) => {
    console.log(`- ${label}: ${count}`);
  });

  const result = await prisma.$transaction(async tx => {
    return tx.user.deleteMany({
      where: {
        id: {
          in: userIdsToDelete
        }
      }
    });
  });

  console.log('');
  console.log(`Готово. Удалено пользователей: ${result.count}. Админ не тронут.`);
}

async function getRelatedDataCounts(userIds) {
  const whereByUserId = {
    userId: {
      in: userIds
    }
  };

  const [
    clients,
    scheduledWorkouts,
    trainingDays,
    programExercises,
    workoutLogs,
    progressMeasurements,
    readReminders,
    userSettings,
    feedback,
    exercises,
    programTemplates,
    programTemplateDays,
    programTemplateExercises,
    emailVerificationTokens
  ] = await Promise.all([
    prisma.client.count({ where: whereByUserId }),
    prisma.scheduledWorkout.count({ where: whereByUserId }),
    prisma.trainingDay.count({ where: whereByUserId }),
    prisma.programExercise.count({ where: whereByUserId }),
    prisma.workoutLog.count({ where: whereByUserId }),
    prisma.progressMeasurement.count({ where: whereByUserId }),
    prisma.readReminder.count({ where: whereByUserId }),
    prisma.userSettings.count({ where: whereByUserId }),
    prisma.feedback.count({ where: whereByUserId }),
    prisma.exercise.count({ where: whereByUserId }),
    prisma.programTemplate.count({ where: whereByUserId }),
    prisma.programTemplateDay.count({
      where: {
        template: {
          is: whereByUserId
        }
      }
    }),
    prisma.programTemplateExercise.count({
      where: {
        templateDay: {
          is: {
            template: {
              is: whereByUserId
            }
          }
        }
      }
    }),
    prisma.emailVerificationToken.count({ where: whereByUserId })
  ]);

  return {
    clients,
    scheduledWorkouts,
    trainingDays,
    programExercises,
    workoutLogs,
    progressMeasurements,
    readReminders,
    userSettings,
    feedback,
    exercises,
    programTemplates,
    programTemplateDays,
    programTemplateExercises,
    emailVerificationTokens
  };
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

main()
  .catch(error => {
    console.error('delete-test-users failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
